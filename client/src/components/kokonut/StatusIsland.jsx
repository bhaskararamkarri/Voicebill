import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "../../lib/utils.js";
import { formatTimer } from "../../utils/format.js";

function EqualizerBars() {
  return (
    <span className="inline-flex h-3.5 items-end gap-[2px]" aria-hidden="true">
      {[0, 1, 2, 3].map((bar) => (
        <motion.span
          key={bar}
          className="w-[2.5px] rounded-full bg-rose-500 dark:bg-rose-400"
          animate={{ height: ["35%", "100%", "45%", "85%", "35%"] }}
          transition={{
            duration: 1.05,
            repeat: Infinity,
            ease: "easeInOut",
            delay: bar * 0.14,
          }}
        />
      ))}
    </span>
  );
}

/**
 * Adapted from Kokonut UI Status Island (Dynamic Island activity pill).
 * Morphs cleanly between idle, listening, transcribing, processing,
 * warning, error, and ready states with expandable live transcript view.
 */
export default function StatusIsland({
  isRecording,
  elapsed,
  isTranscribingChunk,
  isProcessing,
  transcript,
  detectedLanguage,
  error,
  warning,
  canRetryBill = false,
  onRetryBill,
  onDismissError,
  onDismissWarning,
}) {
  const [expanded, setExpanded] = useState(false);

  // Determine the single highest-priority island mode
  let mode = "idle";
  if (error) mode = "error";
  else if (isProcessing) mode = "processing";
  else if (isRecording) mode = "listening";
  else if (warning) mode = "warning";
  else if (canRetryBill) mode = "warning";
  else if (transcript) mode = "ready";

  // Collapse automatically when returning to idle
  useEffect(() => {
    if (mode === "idle") setExpanded(false);
  }, [mode]);

  const canExpand = Boolean(transcript) && mode !== "error";

  const surfaceClass = cn(
    "no-print mx-auto w-full max-w-md overflow-hidden border transition-colors duration-200",
    "shadow-island dark:shadow-island-dark backdrop-blur-xl",
    mode === "error" &&
      "border-rose-200 bg-rose-50/95 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/75 dark:text-rose-100",
    mode === "warning" &&
      "border-amber-200 bg-amber-50/95 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/70 dark:text-amber-100",
    mode === "listening" &&
      "border-rose-200/90 bg-white/95 text-zinc-900 dark:border-rose-500/30 dark:bg-zinc-900/95 dark:text-zinc-100",
    mode === "processing" &&
      "border-emerald-200/90 bg-white/95 text-zinc-900 dark:border-emerald-500/30 dark:bg-zinc-900/95 dark:text-zinc-100",
    (mode === "ready" || mode === "idle") &&
      "border-stone-200/90 bg-white/90 text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-100"
  );

  return (
    <div className="no-print mb-5 flex justify-center">
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        className={cn(surfaceClass, expanded ? "rounded-2xl" : "rounded-full")}
      >
        <div
          className={cn(
            "flex items-center justify-between gap-2.5 px-3.5 py-2",
            canExpand && "cursor-pointer select-none"
          )}
          onClick={() => {
            if (canExpand) setExpanded((prev) => !prev);
          }}
          role={canExpand ? "button" : undefined}
          aria-expanded={canExpand ? expanded : undefined}
        >
          <AnimatePresence mode="wait" initial={false}>
            {mode === "error" && (
              <motion.div
                key="error"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex min-w-0 flex-1 items-center gap-2"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span className="text-xs font-medium leading-snug">{error}</span>
              </motion.div>
            )}

            {mode === "warning" && (
              <motion.div
                key="warning"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex min-w-0 flex-1 items-center gap-2"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="truncate text-xs font-medium">
                  {warning || "No items extracted yet — tap Retry Bill"}
                </span>
              </motion.div>
            )}

            {mode === "processing" && (
              <motion.div
                key="processing"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex min-w-0 flex-1 items-center justify-center gap-2"
              >
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-600 dark:text-emerald-400" />
                <span className="shimmer-label animate-shimmer text-xs font-bold tracking-tight">
                  Creating your bill...
                </span>
              </motion.div>
            )}

            {mode === "listening" && (
              <motion.div
                key="listening"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex min-w-0 flex-1 items-center justify-between gap-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <EqualizerBars />
                  <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    {isTranscribingChunk ? "Transcribing" : "Listening"}
                  </span>
                  {transcript && (
                    <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                      &ldquo;{transcript}&rdquo;
                    </span>
                  )}
                </div>
                <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                  {formatTimer(elapsed)}
                </span>
              </motion.div>
            )}

            {mode === "ready" && (
              <motion.div
                key="ready"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex min-w-0 flex-1 items-center gap-2"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                {detectedLanguage && (
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {detectedLanguage}
                  </span>
                )}
                <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  &ldquo;{transcript}&rdquo;
                </span>
              </motion.div>
            )}

            {mode === "idle" && (
              <motion.div
                key="idle"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex flex-1 items-center justify-center gap-2"
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Ready · Telugu, Hindi, English
                </span>
                <Sparkles className="h-3 w-3 text-emerald-600/80 dark:text-emerald-400/80" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Right action icon */}
          {canRetryBill && onRetryBill && (mode === "error" || mode === "warning") && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRetryBill();
              }}
              className="shrink-0 rounded-full bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Retry Bill
            </button>
          )}
          {mode === "error" && onDismissError && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismissError();
              }}
              aria-label="Dismiss error"
              className="shrink-0 rounded-full p-1 text-rose-500 transition-colors hover:bg-rose-100 dark:hover:bg-rose-900/50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {mode === "warning" && !canExpand && onDismissWarning && (
            <button
              type="button"
              onClick={onDismissWarning}
              aria-label="Dismiss warning"
              className="shrink-0 rounded-full p-1 text-amber-600 transition-colors hover:bg-amber-100 dark:hover:bg-amber-900/50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {canExpand && (
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-200 dark:text-zinc-500",
                expanded && "rotate-180"
              )}
            />
          )}
        </div>

        {/* Expandable full transcript area */}
        <AnimatePresence initial={false}>
          {expanded && canExpand && (
            <motion.div
              key="transcript-drawer"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="overflow-hidden border-t border-stone-200/80 dark:border-zinc-800"
            >
              <div className="px-4 py-3 text-left">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    Full Transcript
                  </span>
                  {detectedLanguage && (
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {detectedLanguage}
                    </span>
                  )}
                </div>
                <p className="break-words text-xs leading-relaxed text-zinc-700 dark:text-zinc-200">
                  &ldquo;{transcript}&rdquo;
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
