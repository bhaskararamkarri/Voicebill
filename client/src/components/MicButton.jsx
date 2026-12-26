import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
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

  useEffect(() => () => {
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
  }, []);

  const startSegment = (stream, mimeType) => {
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);

    const segmentChunks = [];
    let isFinalSegment = false;

    // Attach helper flag so stopRecording() can mark this exact segment as final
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
      // Start the next segment immediately so audio stays seamless,
      // then stop the previous one to finalize and emit its standalone blob.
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
      onError?.("Your browser does not support microphone recording. Please use Chrome, Edge, or Safari.");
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
        onError?.("Microphone permission denied. Please allow mic access in your browser settings.");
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
      // Hold-to-speak releases to stop; single tap keeps recording until Stop is tapped.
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
    ? `Listening... ${formatTimer(elapsed)}`
    : "Tap or Hold to Speak";

  const helperLabel = isProcessing
    ? "Understanding items & calculating ₹ total"
    : isRecording
    ? isTranscribingChunk
      ? "Transcribing speech live · Tap Stop when done"
      : "No time limit · Tap Stop when done"
    : "Speak in Telugu, Hindi, English, or mix";

  return (
    <div className="no-print flex flex-col items-center py-5 sm:py-6">
      <div className="relative flex items-center justify-center">
        {isRecording && (
          <>
            <span className="absolute h-28 w-28 animate-ping rounded-full bg-red-500/25" />
            <span className="absolute h-32 w-32 rounded-full border-2 border-red-400/50" />
          </>
        )}
        {!isRecording && !isProcessing && (
          <span className="absolute h-[116px] w-[116px] rounded-full border border-emerald-600/20 bg-emerald-50/60" />
        )}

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
          className={`relative z-10 flex h-24 w-24 select-none touch-none items-center justify-center rounded-full shadow-lg transition-all duration-200 focus:outline-none focus-visible:ring-4 ${
            isProcessing
              ? "cursor-wait bg-emerald-800 text-white focus-visible:ring-emerald-300"
              : isRecording
              ? "scale-105 bg-red-600 text-white shadow-red-500/35 hover:bg-red-700 focus-visible:ring-red-300"
              : "bg-emerald-700 text-white shadow-emerald-900/25 hover:scale-[1.03] hover:bg-emerald-800 active:scale-95 focus-visible:ring-emerald-300"
          }`}
        >
          {isProcessing ? (
            <Loader2 className="h-10 w-10 animate-spin" strokeWidth={2.2} />
          ) : isRecording ? (
            <Square className="h-8 w-8 fill-white" strokeWidth={2} />
          ) : (
            <Mic className="h-10 w-10" strokeWidth={2.2} />
          )}
        </button>
      </div>

      <p
        className={`mt-4 text-base font-bold tracking-tight tabular-nums ${
          isRecording
            ? "text-red-600"
            : isProcessing
            ? "text-emerald-800"
            : "text-zinc-900"
        }`}
      >
        {stateLabel}
      </p>
      <p className="mt-0.5 text-xs font-medium text-zinc-500">{helperLabel}</p>
    </div>
  );
}
