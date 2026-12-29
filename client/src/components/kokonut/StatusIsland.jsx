import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Loader2,
  X,
} from "lucide-react";
import { cn } from "../../lib/utils.js";
import { formatTimer } from "../../utils/format.js";

const EASE = [0.22, 1, 0.36, 1];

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

  let mode = "idle";
  if (error) mode = "error";
  else if (isProcessing) mode = "processing";
  else if (isRecording) mode = "listening";
  else if (warning || canRetryBill) mode = "warning";
  else if (transcript) mode = "ready";

  useEffect(() => {
    if (mode === "idle") setExpanded(false);
  }, [mode]);

  const canExpand = Boolean(transcript) && mode !== "error";

  return (
    <div
      className={cn(
        "no-print overflow-hidden rounded-lg border transition-colors duration-150",
        mode === "error" &&
          "border-negative/30 bg-sheet text-negative dark:border-negativeDark/35 dark:bg-nightCard dark:text-negativeDark",
        mode === "warning" &&
          "border-pending/30 bg-sheet text-pending dark:border-pendingDark/35 dark:bg-nightCard dark:text-pendingDark",
        (mode === "idle" || mode === "ready" || mode === "listening" || mode === "processing") &&
          "hairline bg-well/50 text-inkSecondary dark:bg-nightWell/50 dark:text-chalkSecondary"
      )}
    >
      <div
        className={cn(
          "flex min-h-9 items-center justify-between gap-2 px-3 py-2",
          canExpand && "cursor-pointer select-none"
        )}
        onClick={() => {
          if (canExpand) setExpanded((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (canExpand && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setExpanded((prev) => !prev);
          }
        }}
        tabIndex={canExpand ? 0 : undefined}
        role={mode === "error" ? "alert" : canExpand ? "button" : "status"}
        aria-live={mode === "error" ? "assertive" : "polite"}
        aria-expanded={canExpand ? expanded : undefined}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {mode === "error" && (
            <>
              <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span className="text-xs leading-snug">{error}</span>
            </>
          )}

          {mode === "warning" && (
            <>
              <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span className="truncate text-xs">
                {warning || "No items extracted — retry bill"}
              </span>
            </>
          )}

          {mode === "processing" && (
            <>
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
              <span className="text-xs font-medium text-ink dark:text-chalk">
                Drafting receipt
              </span>
            </>
          )}

          {mode === "listening" && (
            <>
              <span className="h-2 w-2 shrink-0 rounded-full bg-negative" aria-hidden="true" />
              <span className="shrink-0 text-xs font-medium text-ink dark:text-chalk">
                {isTranscribingChunk ? "Transcribing" : "Listening"}
              </span>
              {transcript && (
                <span className="truncate text-xs text-inkMuted dark:text-chalkMuted">
                  {transcript}
                </span>
              )}
              <span className="ml-auto shrink-0 font-mono text-xs tabular-nums text-inkMuted dark:text-chalkMuted">
                {formatTimer(elapsed)}
              </span>
            </>
          )}

          {mode === "ready" && (
            <>
              <Check className="h-4 w-4 shrink-0 text-positive" strokeWidth={1.5} />
              {detectedLanguage && (
                <span className="shrink-0 rounded-md bg-sheet px-1.5 py-0.5 font-mono text-xs text-inkMuted dark:bg-nightCard dark:text-chalkMuted">
                  {detectedLanguage}
                </span>
              )}
              <span className="truncate text-xs text-ink dark:text-chalk">
                {transcript}
              </span>
            </>
          )}

          {mode === "idle" && (
            <>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-positive" aria-hidden="true" />
              <span className="text-xs text-inkMuted dark:text-chalkMuted">
                Ready · 11 languages
              </span>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {canRetryBill && onRetryBill && (mode === "error" || mode === "warning") && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRetryBill();
              }}
              className="rounded-md bg-accent px-2 py-1 text-xs font-medium text-sheet transition-colors duration-150 hover:bg-accentHover dark:bg-chalk dark:text-night"
            >
              Retry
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
              className="flex h-6 w-6 items-center justify-center rounded-md text-negative hover:bg-negative/10"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
          {mode === "warning" && !canExpand && onDismissWarning && (
            <button
              type="button"
              onClick={onDismissWarning}
              aria-label="Dismiss warning"
              className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-well dark:hover:bg-nightWell"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
          {canExpand && (
            <ChevronDown
              className={cn(
                "h-4 w-4 text-inkMuted transition-transform duration-150 dark:text-chalkMuted",
                expanded && "rotate-180"
              )}
              strokeWidth={1.5}
            />
          )}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {expanded && canExpand && (
          <motion.div
            key="transcript-body"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="border-t hairline px-3 py-3 text-left"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-xs text-inkMuted dark:text-chalkMuted">
                Transcript
              </span>
              {detectedLanguage && (
                <span className="font-mono text-xs text-inkMuted dark:text-chalkMuted">
                  {detectedLanguage}
                </span>
              )}
            </div>
            <p className="break-words text-xs leading-relaxed text-ink dark:text-chalk">
              {transcript}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
