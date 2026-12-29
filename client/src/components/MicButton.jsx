import { useEffect, useRef, useState } from "react";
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
  modifyMode = false,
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
      onError?.("Microphone recording failed. Try again");
    };

    recorderRef.current = recorder;
    recorder.start(250);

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
      onError?.("This browser does not support microphone recording");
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
        onError?.("Microphone permission denied. Allow mic access in browser settings");
      } else if (err?.name === "NotFoundError") {
        onError?.("No microphone detected. Connect a mic and try again");
      } else {
        onError?.("Could not start microphone recording");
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
    ? modifyMode
      ? "Updating bill"
      : "Drafting receipt"
    : isRecording
    ? "Recording"
    : modifyMode
    ? "Speak edit to bill"
    : "Tap to dictate order";

  const helperLabel = isProcessing
    ? "Matching items and calculating totals"
    : isRecording
    ? isTranscribingChunk
      ? "Transcribing live, tap stop to finish"
      : "Tap stop when finished"
    : modifyMode
    ? "Say changes like remove milk or rice 3 kg"
    : "Telugu, Hindi, English, or any mixed order";

  return (
    <div className="no-print flex flex-col items-center py-6 sm:py-8">
      {/* Hardware-inspired flat counter key with fine bezel */}
      <div
        className={cn(
          "flex h-24 w-24 items-center justify-center rounded-full border p-1.5 transition-colors duration-150",
          isRecording
            ? "border-negative/40 bg-negative/10"
            : "hairline-strong bg-well/60 dark:bg-nightWell/70"
        )}
      >
        <button
          type="button"
          disabled={isProcessing}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            if (isRecordingRef.current) stopRecording();
          }}
          onKeyDown={handleKeyDown}
          aria-label={isRecording ? "Stop recording" : "Start speaking your bill"}
          aria-pressed={isRecording}
          aria-busy={isProcessing}
          className={cn(
            "flex h-full w-full select-none touch-none items-center justify-center rounded-full transition-[background-color,transform] duration-150 ease-calm active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
            isProcessing &&
              "cursor-wait bg-well text-inkSecondary dark:bg-nightWell dark:text-chalkSecondary",
            isRecording &&
              "bg-negative text-white hover:bg-negative/90",
            !isRecording &&
              !isProcessing &&
              "bg-accent text-sheet hover:bg-accentHover dark:bg-chalk dark:text-night dark:hover:bg-chalk/90"
          )}
          style={
            !isRecording && !isProcessing
              ? { boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14)" }
              : undefined
          }
        >
          {isProcessing ? (
            <Loader2 className="h-6 w-6 animate-spin" strokeWidth={1.6} />
          ) : isRecording ? (
            <Square className="h-5 w-5 fill-current" strokeWidth={1.5} />
          ) : (
            <Mic className="h-6 w-6" strokeWidth={1.6} />
          )}
        </button>
      </div>

      <div className="mt-4 text-center">
        <div className="flex items-center justify-center gap-2">
          <p
            className={cn(
              "text-sm font-medium",
              isRecording
                ? "text-negative"
                : "text-ink dark:text-chalk"
            )}
          >
            {stateLabel}
          </p>
          {isRecording && (
            <span className="rounded-md bg-well px-1.5 py-0.5 font-mono text-xs tabular-nums text-ink dark:bg-nightWell dark:text-chalk">
              {formatTimer(elapsed)}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-inkMuted dark:text-chalkMuted">
          {helperLabel}
        </p>
      </div>
    </div>
  );
}
