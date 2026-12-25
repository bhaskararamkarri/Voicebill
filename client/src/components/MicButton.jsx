import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { formatTimer } from "../utils/format.js";

const MAX_RECORD_SECONDS = 28;
const HOLD_THRESHOLD_MS = 380;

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

export default function MicButton({ isProcessing, onRecordingComplete, onError }) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const autoStopRef = useRef(null);
  const pressStartRef = useRef(0);
  const startedOnDownRef = useRef(false);

  const cleanupStream = () => {
    clearInterval(timerRef.current);
    clearTimeout(autoStopRef.current);
    timerRef.current = null;
    autoStopRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => () => cleanupStream(), []);

  const stopRecording = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setIsRecording(false);
    cleanupStream();
  };

  const startRecording = async () => {
    if (isProcessing || isRecording) return;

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
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      streamRef.current = stream;
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];
        cleanupStream();
        if (blob.size < 400) {
          onError?.("Recording was too short. Tap or hold the mic and speak your items clearly.");
          return;
        }
        onRecordingComplete?.(blob);
      };

      recorder.onerror = () => {
        cleanupStream();
        setIsRecording(false);
        onError?.("Microphone recording failed. Please try again.");
      };

      recorder.start(200);
      setIsRecording(true);
      setElapsed(0);
      onError?.(null);

      timerRef.current = setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);

      autoStopRef.current = setTimeout(() => {
        stopRecording();
      }, MAX_RECORD_SECONDS * 1000);
    } catch (err) {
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
    if (!isRecording) {
      startedOnDownRef.current = true;
      startRecording();
    } else {
      startedOnDownRef.current = false;
    }
  };

  const handlePointerUp = () => {
    if (isProcessing) return;
    const heldMs = Date.now() - pressStartRef.current;

    if (isRecording) {
      // If user held down to speak (walkie-talkie style), stop on release.
      // If user tapped once to start, keep listening until they tap again.
      if (!startedOnDownRef.current || heldMs >= HOLD_THRESHOLD_MS) {
        stopRecording();
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (isRecording) {
        stopRecording();
      } else {
        startRecording();
      }
    }
  };

  const stateLabel = isProcessing
    ? "Creating Bill..."
    : isRecording
    ? `Listening... ${formatTimer(elapsed)} / 0:${MAX_RECORD_SECONDS}`
    : "Tap or Hold to Speak";

  const helperLabel = isProcessing
    ? "Understanding items & calculating ₹ total"
    : isRecording
    ? "Tap again or release to generate bill"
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
            if (isRecording) stopRecording();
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
        className={`mt-4 text-base font-bold tracking-tight ${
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
