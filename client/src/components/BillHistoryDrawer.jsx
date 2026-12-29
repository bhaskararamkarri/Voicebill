import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  CheckCircle2,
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
  const [filterTab, setFilterTab] = useState("all"); // "all" | "udhaar"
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
        `Gentle payment reminder from *${shopName}*.`,
        `Bill #${bill.billNumber || ""} (${dt}): *${formatINR(bill.grandTotal)}* is pending.`,
      ];
      if (shopSettings?.upiId) {
        lines.push(`Pay easily via UPI: *${shopSettings.upiId}*`);
      }
      lines.push("Thank you!");

      const cleanPhone = String(bill.customerPhone || "").replace(/\D/g, "").slice(-10);
      const target = cleanPhone.length === 10 ? `91${cleanPhone}` : "";
      const url = target
        ? `https://wa.me/${target}?text=${encodeURIComponent(lines.join("\n"))}`
        : `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      onToast?.(err?.message || "Could not open WhatsApp reminder.");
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
      onToast?.(err?.message || "Could not mark bill as paid.");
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

  const handleShareActive = async () => {
    if (!activeBill || !previewRef.current) return;
    setBusyAction("share");
    try {
      const blob = await renderReceiptToPngBlob(previewRef.current);
      const filename = getReceiptFilename(activeBill.billNumber, new Date(activeBill.createdAt));
      const whatsappText = buildWhatsAppReceiptText({
        items: activeBill.items,
        grandTotal: activeBill.grandTotal,
        storeName: activeBill.shopName || shopSettings.shopName,
        billNumber: activeBill.billNumber,
      });
      const result = await shareReceiptImage({
        blob,
        filename,
        grandTotal: activeBill.grandTotal,
        shopName: activeBill.shopName || shopSettings.shopName,
        whatsappText,
      });
      if (result.mode === "fallback") {
        onToast?.(
          result.copied
            ? "Receipt image saved & copied — paste (Ctrl+V) in WhatsApp!"
            : "Receipt image saved — attach it in WhatsApp!"
        );
      } else if (result.mode === "shared") {
        onToast?.("Receipt shared!");
      }
    } catch (err) {
      onToast?.(err.message || "Could not share receipt image.");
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
      onToast?.("Receipt image downloaded!");
    } catch (err) {
      onToast?.(err.message || "Could not download receipt image.");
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
          body { margin: 0; padding: 16px; display: flex; justify-content: center; font-family: system-ui, sans-serif; background: #fff; color: #18181b; }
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
      onToast?.(err?.message || "Could not open print preview.");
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
      onToast?.(err?.message || "Could not delete bill.");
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
          onClick={handleClose}
          className="no-print fixed inset-0 z-50 flex justify-end bg-zinc-950/60 backdrop-blur-sm"
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Bill History"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-l border-stone-200 bg-paper shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3.5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center gap-2">
                {activeBill ? (
                  <button
                    type="button"
                    onClick={() => setActiveBill(null)}
                    aria-label="Back to bill list"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-600 hover:bg-stone-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                    <History className="h-4 w-4" />
                  </div>
                )}
                <div>
                  <h2 className="text-base font-extrabold text-zinc-900 dark:text-zinc-50">
                    {activeBill ? `#${activeBill.billNumber}` : "Bill History"}
                  </h2>
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {activeBill ? "Saved Receipt Preview" : "Stored offline in this browser"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close bill history"
                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-stone-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeBill ? (
              /* Full Receipt Preview Mode */
              <div className="flex flex-1 flex-col overflow-y-auto p-4">
                <div className="flex justify-center">
                  <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                    <ShareableReceiptCard
                      ref={previewRef}
                      shopName={activeBill.shopName || shopSettings.shopName}
                      billNumber={activeBill.billNumber}
                      createdAt={activeBill.createdAt}
                      items={activeBill.items}
                      discount={activeBill.discount || 0}
                      grandTotal={activeBill.grandTotal}
                      qrMode={shopSettings.qrMode}
                      upiId={shopSettings.upiId}
                      customQrDataUrl={shopSettings.customQrDataUrl}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleShareActive}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {busyAction === "share" ? "Preparing..." : "Re-Share on WhatsApp"}
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleDownloadActive}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-bold text-zinc-800 hover:bg-stone-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Download className="h-4 w-4" />
                    Download Image
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintActive}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-bold text-zinc-800 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Printer className="h-4 w-4" />
                    Print Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(activeBill.id)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete Bill
                  </button>
                </div>

                {activeBill.paymentStatus === "udhaar" && (
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-amber-950/30">
                    <div className="col-span-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                      Pending Udhaar
                      {activeBill.customerName ? ` • ${activeBill.customerName}` : ""}
                      {activeBill.customerPhone ? ` (${activeBill.customerPhone})` : ""}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleMarkPaidClick(activeBill)}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 dark:bg-emerald-600"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Paid
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendUdhaarReminder(activeBill)}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-zinc-900 dark:text-amber-200"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp Reminder
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Monthly List Mode */
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="space-y-2.5 border-b border-stone-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/70">
                  {/* All Bills / Pending Udhaar Filter Tabs */}
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-stone-200 bg-stone-100 p-1 dark:border-zinc-800 dark:bg-zinc-950">
                    <button
                      type="button"
                      onClick={() => setFilterTab("all")}
                      className={cn(
                        "rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors",
                        filterTab === "all"
                          ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
                      )}
                    >
                      All Bills ({safeBills.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterTab("udhaar")}
                      className={cn(
                        "rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors",
                        filterTab === "udhaar"
                          ? "bg-amber-500 text-white shadow-sm"
                          : "text-amber-700 hover:text-amber-900 dark:text-amber-400"
                      )}
                    >
                      Pending Udhaar ({pendingUdhaarSummary.count})
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      aria-label="Filter bills by month"
                      className="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-zinc-800 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    >
                      <option value="all">All Months</option>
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
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-emerald-600"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Export CSV
                    </button>
                  </div>

                  {/* Monthly Summary Bar */}
                  <div
                    className={cn(
                      "flex items-center justify-between rounded-xl border px-3.5 py-2.5",
                      filterTab === "udhaar"
                        ? "border-amber-200 bg-amber-50/80 dark:border-amber-500/30 dark:bg-amber-500/10"
                        : "border-emerald-200/80 bg-emerald-50/70 dark:border-emerald-500/20 dark:bg-emerald-500/10"
                    )}
                  >
                    <div>
                      <p
                        className={cn(
                          "text-[10px] font-bold uppercase tracking-wider",
                          filterTab === "udhaar"
                            ? "text-amber-800 dark:text-amber-300"
                            : "text-emerald-800/80 dark:text-emerald-300"
                        )}
                      >
                        {filterTab === "udhaar"
                          ? `Pending Udhaar • ${formatMonthLabel(selectedMonth)}`
                          : formatMonthLabel(selectedMonth)}
                      </p>
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                        {monthlySummary.count}{" "}
                        {monthlySummary.count === 1 ? "bill" : "bills"}
                      </p>
                    </div>
                    <p
                      className={cn(
                        "text-lg font-extrabold tabular-nums",
                        filterTab === "udhaar"
                          ? "text-amber-800 dark:text-amber-300"
                          : "text-emerald-800 dark:text-emerald-300"
                      )}
                    >
                      {formatINR(monthlySummary.totalSales)}
                    </p>
                  </div>

                  {/* Search */}
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search by item name or bill #..."
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-8 pr-3 text-xs font-medium text-zinc-800 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                  </div>
                </div>

                {/* Bill Rows */}
                <div className="flex-1 overflow-y-auto p-3">
                  {filteredBills.length === 0 ? (
                    <div className="px-4 py-12 text-center">
                      <History className="mx-auto h-8 w-8 text-stone-300 dark:text-zinc-700" />
                      <p className="mt-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                        No saved bills yet
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        Completed, printed, or shared bills appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <ul className="space-y-2">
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
                          <li
                            key={bill.id}
                            className={cn(
                              "group rounded-2xl border bg-white px-3.5 py-3 shadow-sm transition-colors dark:bg-zinc-900",
                              isUdhaar
                                ? "border-amber-200/90 hover:border-amber-400 dark:border-amber-500/30"
                                : "border-stone-200/90 hover:border-emerald-300 dark:border-zinc-800 dark:hover:border-emerald-500/40"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setActiveBill(bill)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                                    #{bill.billNumber}
                                  </span>
                                  {isUdhaar && (
                                    <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                                      Udhaar
                                    </span>
                                  )}
                                  <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                    {billItems.length}{" "}
                                    {billItems.length === 1 ? "item" : "items"}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {bill.customerName ? `${bill.customerName} • ` : ""}
                                  {stamp}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-zinc-400 dark:text-zinc-500">
                                  {billItems.map((i) => i?.name || "Item").join(", ")}
                                </p>
                              </button>

                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "text-sm font-extrabold tabular-nums",
                                    isUdhaar
                                      ? "text-amber-700 dark:text-amber-400"
                                      : "text-emerald-800 dark:text-emerald-400"
                                  )}
                                >
                                  {formatINR(bill.grandTotal)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(bill.id)}
                                  aria-label={`Delete bill ${bill.billNumber}`}
                                  className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {isUdhaar && (
                              <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-dashed border-amber-200/80 pt-2 dark:border-amber-500/20">
                                <button
                                  type="button"
                                  onClick={() => handleMarkPaidClick(bill)}
                                  className="flex items-center justify-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800 dark:bg-emerald-600"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Mark Paid
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSendUdhaarReminder(bill)}
                                  className="flex items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-zinc-950 dark:text-amber-200"
                                >
                                  <MessageCircle className="h-3 w-3" />
                                  WhatsApp Reminder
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
