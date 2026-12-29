import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  Download,
  FileSpreadsheet,
  History,
  MessageCircle,
  Printer,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "../lib/utils.js";
import ShareableReceiptCard from "./ShareableReceiptCard.jsx";
import { exportBillsToCsv } from "../utils/billStorage.js";
import {
  buildWhatsAppReceiptText,
  formatINR,
  formatMonthLabel,
  roundCurrency,
} from "../utils/format.js";
import {
  downloadBlob,
  getReceiptFilename,
  renderReceiptToPngBlob,
  shareReceiptImage,
} from "../utils/receiptImage.js";

const EASE = [0.22, 1, 0.36, 1];

export default function BillHistoryDrawer({
  open,
  onClose,
  bills = [],
  shopSettings,
  onDeleteBill,
  onMarkPaid,
  onToast,
}) {
  const safeBills = useMemo(() => (Array.isArray(bills) ? bills.filter(Boolean) : []), [bills]);
  const [filterTab, setFilterTab] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState("all");
  const [query, setQuery] = useState("");
  const [activeBill, setActiveBill] = useState(null);
  const [busyAction, setBusyAction] = useState(null);
  const previewRef = useRef(null);

  const availableMonths = useMemo(() => {
    const set = new Set(safeBills.map((b) => b.monthKey).filter(Boolean));
    return Array.from(set).sort((a, b) => String(b).localeCompare(String(a)));
  }, [safeBills]);

  const pendingUdhaarSummary = useMemo(() => {
    const pending = safeBills.filter((b) => b.paymentStatus === "udhaar");
    const total = roundCurrency(
      pending.reduce((sum, b) => sum + (Number(b.grandTotal) || 0), 0)
    );
    return { count: pending.length, total };
  }, [safeBills]);

  const monthBills = useMemo(() => {
    const byTab =
      filterTab === "udhaar"
        ? safeBills.filter((b) => b.paymentStatus === "udhaar")
        : safeBills;
    if (selectedMonth === "all") return byTab;
    return byTab.filter((b) => b.monthKey === selectedMonth);
  }, [safeBills, selectedMonth, filterTab]);

  const filteredBills = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return monthBills;
    return monthBills.filter(
      (b) =>
        String(b.billNumber || "").toLowerCase().includes(q) ||
        String(b.customerName || "").toLowerCase().includes(q) ||
        (Array.isArray(b.items) ? b.items : []).some((it) =>
          String(it?.display_name || it?.name || "").toLowerCase().includes(q)
        )
    );
  }, [monthBills, query]);

  const handleSendUdhaarReminder = (bill) => {
    if (!bill) return;
    try {
      const parsed = bill.createdAt ? new Date(bill.createdAt) : new Date();
      const safeDt = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
      const dt = safeDt.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      const shopName = bill.shopName || shopSettings?.shopName || "VoiceBill Kirana";
      const lines = [
        `Namaste${bill.customerName ? ` ${bill.customerName}` : ""},`,
        `Payment reminder from *${shopName}*.`,
        `Bill #${bill.billNumber || ""} (${dt}): *${formatINR(bill.grandTotal)}* pending.`,
      ];
      if (shopSettings?.upiId) {
        lines.push(`UPI: *${shopSettings.upiId}*`);
      }
      lines.push("Thank you.");

      const cleanPhone = String(bill.customerPhone || "").replace(/\D/g, "").slice(-10);
      const target = cleanPhone.length === 10 ? `91${cleanPhone}` : "";
      const url = target
        ? `https://wa.me/${target}?text=${encodeURIComponent(lines.join("\n"))}`
        : `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      onToast?.(err?.message || "Could not open WhatsApp reminder");
    }
  };

  const handleMarkPaidClick = async (bill) => {
    if (!bill?.id) return;
    try {
      await onMarkPaid?.(bill.id);
      if (activeBill?.id === bill.id) {
        setActiveBill((prev) => (prev ? { ...prev, paymentStatus: "paid" } : prev));
      }
    } catch (err) {
      onToast?.(err?.message || "Could not mark bill as paid");
    }
  };

  const monthlySummary = useMemo(() => {
    const totalSales = roundCurrency(
      monthBills.reduce((sum, b) => sum + (Number(b.grandTotal) || 0), 0)
    );
    return { count: monthBills.length, totalSales };
  }, [monthBills]);

  const handleClose = () => {
    setActiveBill(null);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setActiveBill(null);
        onClose?.();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleShareActive = async () => {
    if (!activeBill || !previewRef.current) return;
    setBusyAction("share");
    try {
      const blob = await renderReceiptToPngBlob(previewRef.current);
      const filename = getReceiptFilename(activeBill.billNumber, new Date(activeBill.createdAt));
      const whatsappText = buildWhatsAppReceiptText({
        items: activeBill.items,
        grandTotal: activeBill.grandTotal,
        storeName: activeBill.shopName || shopSettings?.shopName,
        billNumber: activeBill.billNumber,
      });
      const result = await shareReceiptImage({
        blob,
        filename,
        grandTotal: activeBill.grandTotal,
        shopName: activeBill.shopName || shopSettings?.shopName,
        whatsappText,
      });
      if (result.mode === "fallback") {
        onToast?.(
          result.copied
            ? "Receipt copied — paste (Ctrl+V) in WhatsApp"
            : "Receipt saved — attach it in WhatsApp"
        );
      } else if (result.mode === "shared") {
        onToast?.("Receipt shared");
      }
    } catch (err) {
      onToast?.(err.message || "Could not share receipt image");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadActive = async () => {
    if (!activeBill || !previewRef.current) return;
    setBusyAction("download");
    try {
      const blob = await renderReceiptToPngBlob(previewRef.current);
      const filename = getReceiptFilename(activeBill.billNumber, new Date(activeBill.createdAt));
      downloadBlob(blob, filename);
      onToast?.("Receipt image downloaded");
    } catch (err) {
      onToast?.(err.message || "Could not download receipt image");
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrintActive = () => {
    if (!previewRef.current) return;
    try {
      const win = window.open("", "_blank", "width=420,height=680");
      if (!win || !win.document) {
        window.print();
        return;
      }
      const safeTitle = String(activeBill?.billNumber || "").replace(/[<>&"']/g, "");
      win.document.write(`<!doctype html><html><head><title>Receipt ${safeTitle}</title>
        <style>
          body { margin: 0; padding: 16px; display: flex; justify-content: center; font-family: system-ui, sans-serif; background: #fff; color: #1f1b16; }
        </style></head><body>${previewRef.current.outerHTML}</body></html>`);
      win.document.close();
      win.focus();
      setTimeout(() => {
        try {
          win.print();
          win.close();
        } catch {
          // Ignore print window close errors
        }
      }, 250);
    } catch (err) {
      onToast?.(err?.message || "Could not open print preview");
    }
  };

  const handleDelete = async (billId) => {
    if (!billId) return;
    try {
      await onDeleteBill?.(billId);
      if (activeBill?.id === billId) {
        setActiveBill(null);
      }
    } catch (err) {
      onToast?.(err?.message || "Could not delete bill");
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="history-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE }}
          onClick={handleClose}
          className="no-print fixed inset-0 z-50 flex justify-end bg-night/60"
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Bill History"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.24, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-l hairline bg-paper dark:bg-night"
          >
            {/* Header */}
            <div className="flex h-14 items-center justify-between border-b hairline bg-sheet px-4 dark:bg-nightCard">
              <div className="flex items-center gap-2.5">
                {activeBill ? (
                  <button
                    type="button"
                    onClick={() => setActiveBill(null)}
                    aria-label="Back to bill list"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-inkSecondary hover:bg-well hover:text-ink dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
                  >
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                ) : (
                  <History className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
                )}
                <div className="flex items-baseline gap-2">
                  <h2 className="text-sm font-medium text-ink dark:text-chalk">
                    {activeBill ? activeBill.billNumber : "Bill history"}
                  </h2>
                  {!activeBill && (
                    <span className="text-xs text-inkMuted dark:text-chalkMuted">
                      Local ledger
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close bill history"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-inkMuted hover:bg-well hover:text-ink dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-chalk"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {activeBill ? (
              /* Preview Mode */
              <div className="flex flex-1 flex-col overflow-y-auto p-4">
                <div className="flex justify-center">
                  <div className="w-full max-w-[360px] overflow-hidden rounded-xl border hairline bg-white shadow-ledger">
                    <ShareableReceiptCard
                      ref={previewRef}
                      shopName={activeBill.shopName || shopSettings?.shopName}
                      billNumber={activeBill.billNumber}
                      createdAt={activeBill.createdAt}
                      items={activeBill.items}
                      discount={activeBill.discount || 0}
                      grandTotal={activeBill.grandTotal}
                      qrMode={shopSettings?.qrMode}
                      upiId={shopSettings?.upiId}
                      customQrDataUrl={shopSettings?.customQrDataUrl}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleShareActive}
                    className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-2.5 py-2 text-xs font-medium text-sheet hover:bg-accentHover disabled:opacity-60 dark:bg-chalk dark:text-night"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{busyAction === "share" ? "Preparing" : "WhatsApp"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleDownloadActive}
                    className="flex h-9 items-center justify-center gap-2 rounded-lg border hairline bg-sheet px-3 text-xs font-medium text-ink hover:bg-well disabled:opacity-60 dark:bg-nightCard dark:text-chalk dark:hover:bg-nightWell"
                  >
                    <Download className="h-4 w-4" strokeWidth={1.5} />
                    Save PNG
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintActive}
                    className="flex h-9 items-center justify-center gap-2 rounded-lg border hairline bg-sheet px-3 text-xs font-medium text-ink hover:bg-well dark:bg-nightCard dark:text-chalk dark:hover:bg-nightWell"
                  >
                    <Printer className="h-4 w-4" strokeWidth={1.5} />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(activeBill.id)}
                    className="flex h-9 items-center justify-center gap-2 rounded-lg border border-negative/30 bg-sheet px-3 text-xs font-medium text-negative hover:bg-negative/10 dark:bg-nightCard"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    Delete
                  </button>
                </div>

                {activeBill.paymentStatus === "udhaar" && (
                  <div className="mt-3 rounded-xl border border-pending/30 bg-sheet p-3 dark:bg-nightCard">
                    <p className="text-xs font-medium text-pending dark:text-pendingDark">
                      Pending udhaar
                      {activeBill.customerName ? ` · ${activeBill.customerName}` : ""}
                      {activeBill.customerPhone ? ` · ${activeBill.customerPhone}` : ""}
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleMarkPaidClick(activeBill)}
                        className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-sheet hover:bg-accentHover dark:bg-chalk dark:text-night"
                      >
                        <Check className="h-4 w-4" strokeWidth={1.5} />
                        Mark paid
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendUdhaarReminder(activeBill)}
                        className="flex h-9 items-center justify-center gap-1.5 rounded-lg border hairline bg-paper px-3 text-xs font-medium text-ink hover:bg-well dark:bg-night dark:text-chalk dark:hover:bg-nightWell"
                      >
                        <MessageCircle className="h-4 w-4" strokeWidth={1.5} />
                        Remind
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* List Mode */
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="space-y-3 border-b hairline bg-sheet p-4 dark:bg-nightCard">
                  {/* Tabs */}
                  <div className="grid grid-cols-2 gap-1 rounded-lg border hairline bg-well/60 p-1 dark:bg-nightWell/60">
                    <button
                      type="button"
                      onClick={() => setFilterTab("all")}
                      className={cn(
                        "h-8 rounded-md px-2 text-xs font-medium transition-colors duration-150",
                        filterTab === "all"
                          ? "bg-sheet text-ink shadow-sm dark:bg-nightCard dark:text-chalk"
                          : "text-inkMuted hover:text-ink dark:text-chalkMuted dark:hover:text-chalk"
                      )}
                    >
                      All bills{" "}
                      <span className="ml-1 font-mono tabular-nums text-inkMuted dark:text-chalkMuted">
                        {safeBills.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterTab("udhaar")}
                      className={cn(
                        "h-8 rounded-md px-2 text-xs font-medium transition-colors duration-150",
                        filterTab === "udhaar"
                          ? "bg-sheet text-pending shadow-sm dark:bg-nightCard dark:text-pendingDark"
                          : "text-inkMuted hover:text-ink dark:text-chalkMuted dark:hover:text-chalk"
                      )}
                    >
                      Udhaar{" "}
                      <span className="ml-1 font-mono tabular-nums">
                        {pendingUdhaarSummary.count}
                      </span>
                    </button>
                  </div>

                  {/* Month + CSV */}
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      aria-label="Filter bills by month"
                      className="h-9 flex-1 rounded-lg border hairline bg-paper px-3 text-xs font-medium text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 dark:bg-night dark:text-chalk"
                    >
                      <option value="all">All months</option>
                      {availableMonths.map((m) => (
                        <option key={m} value={m}>
                          {formatMonthLabel(m)}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={monthBills.length === 0}
                      onClick={() => exportBillsToCsv(monthBills, selectedMonth)}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border hairline bg-sheet px-3 text-xs font-medium text-ink hover:bg-well disabled:cursor-not-allowed disabled:opacity-45 dark:bg-night dark:text-chalk dark:hover:bg-nightWell"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
                      CSV
                    </button>
                  </div>

                  {/* Summary Strip */}
                  <div className="flex items-baseline justify-between border-t hairline pt-3">
                    <div>
                      <p className="text-xs text-inkMuted dark:text-chalkMuted">
                        {filterTab === "udhaar" ? "Pending udhaar" : formatMonthLabel(selectedMonth)}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-inkSecondary dark:text-chalkSecondary">
                        {monthlySummary.count}{" "}
                        {monthlySummary.count === 1 ? "bill" : "bills"}
                      </p>
                    </div>
                    <p
                      className={cn(
                        "font-mono text-xl font-medium tabular-nums",
                        filterTab === "udhaar"
                          ? "text-pending dark:text-pendingDark"
                          : "text-ink dark:text-chalk"
                      )}
                    >
                      {formatINR(monthlySummary.totalSales)}
                    </p>
                  </div>

                  {/* Search */}
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkMuted dark:text-chalkMuted"
                      strokeWidth={1.5}
                    />
                    <input
                      id="history-search-input"
                      type="text"
                      aria-label="Search saved bills"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search bills"
                      className="h-9 w-full rounded-lg border hairline bg-well/40 pl-9 pr-3 text-xs text-ink placeholder:text-inkMuted focus:bg-paper dark:bg-nightWell/40 dark:text-chalk dark:placeholder:text-chalkMuted dark:focus:bg-night"
                    />
                  </div>
                </div>

                {/* Bill Rows */}
                <div className="flex-1 overflow-y-auto p-3">
                  {filteredBills.length === 0 ? (
                    <div className="px-4 py-12 text-center">
                      <p className="text-sm font-medium text-ink dark:text-chalk">
                        No bills recorded
                      </p>
                      <p className="mt-1 text-xs text-inkMuted dark:text-chalkMuted">
                        Completed, printed, or shared bills appear here
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y hairline rounded-xl border hairline bg-sheet dark:bg-nightCard">
                      {filteredBills.map((bill) => {
                        const parsedDt = bill.createdAt ? new Date(bill.createdAt) : new Date();
                        const dt = Number.isNaN(parsedDt.getTime()) ? new Date() : parsedDt;
                        const stamp = dt.toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        });
                        const billItems = Array.isArray(bill.items) ? bill.items : [];
                        const isUdhaar = bill.paymentStatus === "udhaar";
                        return (
                          <li key={bill.id} className="px-4 py-3">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setActiveBill(bill)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-medium text-ink dark:text-chalk">
                                    {bill.billNumber}
                                  </span>
                                  {isUdhaar && (
                                    <span className="rounded-md bg-pending/10 px-1.5 py-0.5 text-xs text-pending dark:bg-pendingDark/15 dark:text-pendingDark">
                                      Udhaar
                                    </span>
                                  )}
                                  <span className="font-mono text-xs tabular-nums text-inkMuted dark:text-chalkMuted">
                                    {billItems.length} {billItems.length === 1 ? "item" : "items"}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs text-inkMuted dark:text-chalkMuted">
                                  {bill.customerName ? `${bill.customerName} · ` : ""}
                                  {stamp}
                                </p>
                                <p className="mt-0.5 truncate text-xs text-inkSecondary dark:text-chalkSecondary">
                                  {billItems.map((i) => i?.name || "Item").join(", ")}
                                </p>
                              </button>

                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "font-mono text-sm font-medium tabular-nums",
                                    isUdhaar
                                      ? "text-pending dark:text-pendingDark"
                                      : "text-ink dark:text-chalk"
                                  )}
                                >
                                  {formatINR(bill.grandTotal)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(bill.id)}
                                  aria-label={`Delete bill ${bill.billNumber}`}
                                  className="flex h-7 w-7 items-center justify-center rounded-md text-inkMuted hover:bg-well hover:text-negative dark:text-chalkMuted dark:hover:bg-nightWell"
                                >
                                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                </button>
                              </div>
                            </div>

                            {isUdhaar && (
                              <div className="mt-2.5 grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleMarkPaidClick(bill)}
                                  className="flex h-8 items-center justify-center gap-1.5 rounded-lg bg-accent px-2.5 text-xs font-medium text-sheet hover:bg-accentHover dark:bg-chalk dark:text-night"
                                >
                                  <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  Mark paid
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSendUdhaarReminder(bill)}
                                  className="flex h-8 items-center justify-center gap-1.5 rounded-lg border hairline bg-paper px-2.5 text-xs font-medium text-ink hover:bg-well dark:bg-night dark:text-chalk dark:hover:bg-nightWell"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  Remind
                                </button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
