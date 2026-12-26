import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, Mic, Square } from "lucide-react";
import { cn } from "../lib/utils.js";
import { formatTimer } from "../utils/format.js";

// Safely under Sarvam Saaras REST API's 30-second per-request limit
const CHUNK_INTERVAL_MS = 25000;
const HOLD_THRESHOLD_MS = 380;
const MIN_CHUNK_BYTES = 400;

function pickSupportedMimeType() {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

export default function MicButton({
  isProcessing,
  isTranscribingChunk,
  onSessionStart,
  onAudioChunk,
  onSessionStop,
  onStateChange,
  onError,
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const mimeTypeRef = useRef("");
  const timerRef = useRef(null);
  const chunkTimerRef = useRef(null);
  const isRecordingRef = useRef(false);
  const pressStartRef = useRef(0);
  const startedOnDownRef = useRef(false);

  // Sync live recording state & timer up to StatusIsland
  useEffect(() => {
    onStateChange?.({ isRecording, elapsed });
  }, [isRecording, elapsed, onStateChange]);

  const stopTimers = () => {
    clearInterval(timerRef.current);
    clearTimeout(chunkTimerRef.current);
    timerRef.current = null;
    chunkTimerRef.current = null;
  };

  const cleanupStream = () => {
    stopTimers();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(
    () => () => {
      isRecordingRef.current = false;
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // Ignore teardown errors on unmount
        }
      }
      cleanupStream();
    },
    []
  );

  const startSegment = (stream, mimeType) => {
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);

    const segmentChunks = [];
    let isFinalSegment = false;

    recorder._markFinal = () => {
      isFinalSegment = true;
    };

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        segmentChunks.push(event.data);
      }
    };

    recorder.onstop = () => {
      const finalMime = recorder.mimeType || mimeType || "audio/webm";
      const blob = new Blob(segmentChunks, { type: finalMime });

      if (blob.size >= MIN_CHUNK_BYTES) {
        onAudioChunk?.(blob);
      }

      if (isFinalSegment) {
        cleanupStream();
        onSessionStop?.();
      }
    };

    recorder.onerror = () => {
      if (isFinalSegment) return;
      isRecordingRef.current = false;
      setIsRecording(false);
      cleanupStream();
      onError?.("Microphone recording failed. Please try again.");
    };

    recorderRef.current = recorder;
    recorder.start(250);

    // Automatically rotate to a fresh MediaRecorder segment every 25s
    // on the same active MediaStream so there is no permission re-prompt.
    clearTimeout(chunkTimerRef.current);
    chunkTimerRef.current = setTimeout(() => {
      if (!isRecordingRef.current || !streamRef.current) return;
      const previous = recorderRef.current;
      startSegment(streamRef.current, mimeTypeRef.current);
      if (previous && previous.state !== "inactive") {
        previous.stop();
      }
    }, CHUNK_INTERVAL_MS);
  };

  const stopRecording = () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    setIsRecording(false);
    stopTimers();

    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder._markFinal?.();
      recorder.stop();
    } else {
      cleanupStream();
      onSessionStop?.();
    }
  };

  const startRecording = async () => {
    if (isProcessing || isRecordingRef.current) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError?.(
        "Your browser does not support microphone recording. Please use Chrome, Edge, or Safari."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const mimeType = pickSupportedMimeType();
      streamRef.current = stream;
      mimeTypeRef.current = mimeType;
      isRecordingRef.current = true;

      onSessionStart?.();
      setIsRecording(true);
      setElapsed(0);
      onError?.(null);

      startSegment(stream, mimeType);

      timerRef.current = setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      isRecordingRef.current = false;
      cleanupStream();
      setIsRecording(false);
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        onError?.(
          "Microphone permission denied. Please allow mic access in your browser settings."
        );
      } else if (err?.name === "NotFoundError") {
        onError?.("No microphone detected. Please connect a mic and try again.");
      } else {
        onError?.("Could not start microphone recording. Please try again.");
      }
    }
  };

  const handlePointerDown = (e) => {
    if (isProcessing || e.button > 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pressStartRef.current = Date.now();
    if (!isRecordingRef.current) {
      startedOnDownRef.current = true;
      startRecording();
    } else {
      startedOnDownRef.current = false;
    }
  };

  const handlePointerUp = () => {
    if (isProcessing) return;
    const heldMs = Date.now() - pressStartRef.current;

    if (isRecordingRef.current) {
      if (!startedOnDownRef.current || heldMs >= HOLD_THRESHOLD_MS) {
        stopRecording();
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (isRecordingRef.current) {
        stopRecording();
      } else {
        startRecording();
      }
    }
  };

  const stateLabel = isProcessing
    ? "Creating Bill..."
    : isRecording
    ? `Listening · ${formatTimer(elapsed)}`
    : "Tap or Hold to Speak";

  const helperLabel = isProcessing
    ? "Extracting items & computing ₹ total"
    : isRecording
    ? isTranscribingChunk
      ? "Transcribing live · Tap Stop when done"
      : "Unlimited duration · Tap Stop when done"
    : "Speak naturally in any Indian language mix";

  return (
    <div className="no-print flex flex-col items-center pb-4 pt-6 sm:pt-8">
      <div className="relative flex items-center justify-center">
        {/* Ambient / Active Rings */}
        {isRecording ? (
          <>
            <motion.span
              className="absolute h-28 w-28 rounded-full bg-rose-500/20 dark:bg-rose-500/25"
              animate={{ scale: [1, 1.32, 1], opacity: [0.6, 0, 0.6] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
            />
            <span className="absolute h-[126px] w-[126px] rounded-full border border-rose-400/50 dark:border-rose-500/40" />
          </>
        ) : (
          !isProcessing && (
            <>
              <span className="absolute h-[120px] w-[120px] rounded-full border border-emerald-600/15 bg-emerald-50/70 dark:border-emerald-400/15 dark:bg-emerald-500/5" />
              <span className="absolute h-[142px] w-[142px] rounded-full border border-stone-200/70 dark:border-zinc-800/70" />
            </>
          )
        )}

        <motion.button
          type="button"
          disabled={isProcessing}
          whileHover={isProcessing ? undefined : { scale: 1.04 }}
          whileTap={isProcessing ? undefined : { scale: 0.94 }}
          transition={{ type: "spring", stiffness: 450, damping: 24 }}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            if (isRecordingRef.current) stopRecording();
          }}
          onKeyDown={handleKeyDown}
          aria-label={isRecording ? "Stop recording" : "Start speaking your bill"}
          className={cn(
            "relative z-10 flex h-24 w-24 select-none touch-none items-center justify-center rounded-full text-white shadow-xl focus:outline-none focus-visible:ring-4",
            isProcessing &&
              "cursor-wait bg-gradient-to-br from-emerald-700 to-emerald-900 shadow-emerald-900/25 focus-visible:ring-emerald-300",
            isRecording &&
              "bg-gradient-to-br from-rose-500 to-rose-600 shadow-rose-500/35 focus-visible:ring-rose-300 dark:shadow-rose-900/50",
            !isRecording &&
              !isProcessing &&
              "bg-gradient-to-br from-emerald-600 to-emerald-800 shadow-emerald-900/25 ring-1 ring-white/20 focus-visible:ring-emerald-300 dark:from-emerald-500 dark:to-emerald-700 dark:shadow-emerald-950/60"
          )}
        >
          <AnimatePresence mode="wait" initial={false}>
            {isProcessing ? (
              <motion.span
                key="loader"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.14 }}
              >
                <Loader2 className="h-9 w-9 animate-spin" strokeWidth={2.2} />
              </motion.span>
            ) : isRecording ? (
              <motion.span
                key="stop"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.14 }}
              >
                <Square className="h-7 w-7 fill-white" strokeWidth={2} />
              </motion.span>
            ) : (
              <motion.span
                key="mic"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.14 }}
              >
                <Mic className="h-9 w-9" strokeWidth={2.1} />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      <p
        className={cn(
          "mt-5 text-[15px] font-bold tracking-tight tabular-nums",
          isRecording
            ? "text-rose-600 dark:text-rose-400"
            : isProcessing
            ? "text-emerald-800 dark:text-emerald-400"
            : "text-zinc-900 dark:text-zinc-50"
        )}
      >
        {stateLabel}
      </p>
      <p className="mt-0.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
        {helperLabel}
      </p>
    </div>
  );
}
