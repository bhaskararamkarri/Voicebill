import { ReceiptText } from "lucide-react";
import { LANGUAGE_OPTIONS } from "../utils/format.js";

export default function Header({ language, onLanguageChange }) {
  return (
    <header className="no-print sticky top-0 z-20 border-b border-stone-200/80 bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
            <ReceiptText className="h-5 w-5" strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-zinc-900 leading-none">
              VoiceBill
            </h1>
            <p className="mt-0.5 text-[11px] font-medium text-zinc-500 leading-none">
              Voice Kirana Billing
            </p>
          </div>
        </div>

        <div
          role="radiogroup"
          aria-label="Voice readout language"
          className="flex items-center rounded-full border border-stone-200 bg-white p-0.5 shadow-sm"
        >
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = language === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onLanguageChange(opt.key)}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-all sm:px-3 ${
                  active
                    ? "bg-emerald-700 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
