/**
 * Shared "Export Statement" popup + formatted Excel download.
 * Usage:
 *   ExportStatement.open({
 *     transactions: [{ type: "topup"|"refund"|"withdrawal"|"expense",
 *                      amount, description, created_at, reference?, label? }],
 *     showPeriod: true,   // show the All time / This month / Past 7 days picker
 *     note: "optional text shown under the heading",
 *     opener: element     // focus returns here on close
 *   });
 */
(function () {
  const CSS = `
.export-overlay { position: fixed; inset: 0; background: rgba(15,23,42,.55); display: none; align-items: center; justify-content: center; padding: 16px; z-index: 1000; }
.export-overlay.open { display: flex; }
.export-modal { background: #fff; border-radius: 16px; width: 100%; max-width: 460px; max-height: 90vh; overflow-y: auto; box-shadow: 0 20px 50px rgba(0,0,0,.25); }
.export-head { display: flex; align-items: center; justify-content: space-between; padding: 18px 20px 8px; }
.export-head h3 { margin: 0; font-size: 18px; }
.export-close { background: none; border: 0; font-size: 20px; cursor: pointer; color: #64748b; padding: 4px 8px; }
.export-body { padding: 8px 20px 20px; }
.export-body label { display: block; font-size: 13px; font-weight: 600; margin: 8px 0 6px; color: #475569; }
.export-body select { width: 100%; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; background: #fff; }
.export-range { font-size: 13px; color: #64748b; margin: 10px 0 12px; }
.export-summary { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.export-stat { background: #f8fafc; border-radius: 10px; padding: 12px; }
.export-stat span { display: block; font-size: 12px; color: #64748b; }
.export-stat strong { font-size: 17px; }
.export-stat.in strong { color: #16a34a; }
.export-stat.out strong { color: #dc2626; }
.export-net { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; padding: 12px; border-top: 1px solid #e2e8f0; font-weight: 600; }
.export-actions { display: flex; gap: 10px; margin-top: 16px; }
.export-actions button { flex: 1; padding: 12px; border-radius: 10px; font: inherit; font-weight: 600; cursor: pointer; border: 1px solid #cbd5e1; background: #fff; }
.export-actions .export-download { background: var(--primary-blue, #2563eb); color: #fff; border-color: transparent; }
.export-actions button:disabled { opacity: .5; cursor: not-allowed; }

/* ---- hover & entrance animations ---- */
.export-overlay.open { animation: exFade .2s ease-out; }
.export-overlay.open .export-modal { animation: exPop .32s cubic-bezier(.2,.9,.3,1.25); }
@keyframes exFade { from { opacity: 0; } to { opacity: 1; } }
@keyframes exPop { from { opacity: 0; transform: translateY(16px) scale(.94); } to { opacity: 1; transform: none; } }
@keyframes exBob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(3px); } }
@keyframes exWiggle { 0%,100% { transform: rotate(0); } 25% { transform: rotate(-12deg); } 75% { transform: rotate(12deg); } }

.export-stat { transition: transform .2s ease, box-shadow .2s ease, background .2s ease; cursor: default; }
.export-stat:hover { transform: translateY(-4px); box-shadow: 0 8px 18px rgba(15,23,42,.12); background: #fff; }
.export-stat.in:hover { box-shadow: 0 8px 18px rgba(22,163,74,.2); }
.export-stat.out:hover { box-shadow: 0 8px 18px rgba(220,38,38,.2); }
.export-stat strong { display: inline-block; transition: transform .2s ease; }
.export-stat:hover strong { transform: scale(1.1); }

.export-close { transition: transform .25s ease, color .2s ease, background .2s ease; border-radius: 50%; width: 36px; height: 36px; line-height: 1; }
.export-close:hover { transform: rotate(90deg); color: #dc2626; background: #fee2e2; }

.export-body select { transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease; }
.export-body select:hover { border-color: var(--primary-blue, #2563eb); transform: translateY(-1px); }
.export-body select:focus { outline: none; border-color: var(--primary-blue, #2563eb); box-shadow: 0 0 0 3px rgba(37,99,235,.2); }

.export-actions button { position: relative; overflow: hidden; transition: transform .2s ease, box-shadow .2s ease, background .2s ease; }
.export-actions button:not(:disabled):hover { transform: translateY(-2px); box-shadow: 0 8px 16px rgba(15,23,42,.15); }
.export-actions button:not(:disabled):active { transform: translateY(0) scale(.97); box-shadow: none; }
.export-actions .export-download::after { content: ""; position: absolute; top: 0; left: -80%; width: 50%; height: 100%; background: linear-gradient(120deg, transparent, rgba(255,255,255,.45), transparent); transform: skewX(-20deg); }
.export-actions .export-download:not(:disabled):hover::after { left: 130%; transition: left .6s ease; }
.export-actions .export-download i { margin-right: 6px; }
.export-actions .export-download:not(:disabled):hover i { animation: exBob .6s ease infinite; }
#exportCancel:hover { background: #f1f5f9; }

/* Export Statement card on the wallet page */
#exportBtn .action-icon { transition: transform .25s ease; }
#exportBtn:hover .action-icon { animation: exWiggle .5s ease; }

@media (prefers-reduced-motion: reduce) {
  .export-overlay.open, .export-overlay.open .export-modal, .export-actions button i, #exportBtn .action-icon { animation: none !important; }
  .export-stat, .export-close, .export-actions button { transition: none; }
}
`;

  const HTML = `
<div class="export-overlay" id="exportOverlay" aria-hidden="true">
  <div class="export-modal" role="dialog" aria-modal="true" aria-labelledby="exportTitle">
    <div class="export-head">
      <h3 id="exportTitle"><i class="fa-solid fa-file-arrow-down"></i> Export Statement</h3>
      <button type="button" class="export-close" id="exportClose" aria-label="Close">&times;</button>
    </div>
    <div class="export-body">
      <div id="exportPeriodWrap">
        <label for="exportPeriod">Period</label>
        <select id="exportPeriod">
          <option value="all">All time</option>
          <option value="month">This month</option>
          <option value="week">Past 7 days</option>
        </select>
      </div>
      <p class="export-range" id="exportRange"></p>

      <div class="export-summary">
        <div class="export-stat"><span>Transactions</span><strong id="exCount">0</strong></div>
        <div class="export-stat in"><span>Topped up</span><strong id="exTopup">$0.00</strong></div>
        <div class="export-stat out"><span>Spent</span><strong id="exSpent">$0.00</strong></div>
        <div class="export-stat out"><span>Withdrawn</span><strong id="exWithdrawn">$0.00</strong></div>
        <div class="export-stat in"><span>Refunds</span><strong id="exRefund">$0.00</strong></div>
      </div>
      <div class="export-net"><span>Net change</span><span id="exNet">$0.00</span></div>

      <div class="export-actions">
        <button type="button" id="exportCancel">Cancel</button>
        <button type="button" class="export-download" id="exportXlsx">
          <i class="fa-solid fa-file-excel"></i> Excel (.xlsx)
        </button>
      </div>
    </div>
  </div>
</div>`;

  const LABELS = { topup: "Top up", refund: "Refund", withdrawal: "Withdrawal", expense: "Expense" };
  const IN_TYPES = ["topup", "refund"];
  const EXCELJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js";

  const money = (n) => `$${Number(n || 0).toFixed(2)}`;
  const pad = (n) => String(n).padStart(2, "0");
  const fmtDate = (d) => new Date(d).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" });

  let el = null;
  const state = { list: [], showPeriod: true, opener: null };

  function ensureDom() {
    if (el) return;
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    const wrap = document.createElement("div");
    wrap.innerHTML = HTML;
    document.body.appendChild(wrap.firstElementChild);

    const $ = (id) => document.getElementById(id);
    el = {
      overlay: $("exportOverlay"), periodWrap: $("exportPeriodWrap"), period: $("exportPeriod"),
      range: $("exportRange"), xlsx: $("exportXlsx"),
    };

    el.period.addEventListener("change", render);
    el.xlsx.addEventListener("click", downloadXlsx);
    $("exportClose").addEventListener("click", close);
    $("exportCancel").addEventListener("click", close);
    el.overlay.addEventListener("click", (e) => { if (e.target === el.overlay) close(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && el.overlay.classList.contains("open")) close();
    });
  }

  function currentList() {
    if (!state.showPeriod) return state.list;
    const now = new Date();
    let start = null;
    if (el.period.value === "month") start = new Date(now.getFullYear(), now.getMonth(), 1);
    if (el.period.value === "week") { start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 6); }
    return start ? state.list.filter((tx) => new Date(tx.created_at) >= start) : state.list;
  }

  function summarise(list) {
    const s = { count: list.length, topup: 0, spent: 0, withdrawn: 0, refund: 0 };
    list.forEach((tx) => {
      const amt = parseFloat(tx.amount) || 0;
      if (tx.type === "topup") s.topup += amt;
      else if (tx.type === "refund") s.refund += amt;
      else if (tx.type === "withdrawal") s.withdrawn += amt;
      else s.spent += amt;
    });
    s.net = s.topup + s.refund - s.spent - s.withdrawn;
    return s;
  }

  function render() {
    const list = currentList();
    const s = summarise(list);
    const set = (id, v) => (document.getElementById(id).textContent = v);
    set("exCount", s.count);
    set("exTopup", money(s.topup));
    set("exSpent", money(s.spent));
    set("exWithdrawn", money(s.withdrawn));
    set("exRefund", money(s.refund));
    set("exNet", `${s.net < 0 ? "-" : "+"}${money(Math.abs(s.net))}`);

    const rangeText = list.length
      ? `${fmtDate(list[list.length - 1].created_at)} - ${fmtDate(list[0].created_at)}`
      : "No transactions to export.";
    el.range.textContent = state.note ? `${state.note}${list.length ? " (" + rangeText + ")" : ""}` : rangeText;
    el.xlsx.disabled = list.length === 0;
  }

  function open(opts = {}) {
    ensureDom();
    state.list = [...(opts.transactions || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    state.showPeriod = opts.showPeriod !== false;
    state.note = opts.note || "";
    state.opener = opts.opener || null;
    el.periodWrap.style.display = state.showPeriod ? "" : "none";
    el.period.value = "all";
    render();
    el.overlay.classList.add("open");
    el.overlay.setAttribute("aria-hidden", "false");
    document.getElementById("exportClose").focus();
  }

  function close() {
    el.overlay.classList.remove("open");
    el.overlay.setAttribute("aria-hidden", "true");
    if (state.opener) state.opener.focus();
  }

  function loadExcelJS() {
    if (window.ExcelJS) return Promise.resolve(true);
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = EXCELJS_URL;
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  async function downloadXlsx() {
    const list = currentList();
    if (!list.length) return;
    if (!(await loadExcelJS())) { alert("Couldn't load the Excel export. Please check your connection and try again."); return; }

    const hasRef = list.some((tx) => tx.reference);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Transactions", { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = [
      { header: "Date", key: "date", width: 15 },
      { header: "Time", key: "time", width: 9 },
      { header: "Type", key: "type", width: 16 },
      { header: "Description", key: "desc", width: 55 },
      { header: "Amount (SGD)", key: "amt", width: 16 },
      ...(hasRef ? [{ header: "Reference", key: "ref", width: 36 }] : []),
    ];
    const lastCol = hasRef ? 6 : 5;

    const head = ws.getRow(1);
    head.height = 22;
    head.eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
      c.alignment = { vertical: "middle", horizontal: "left" };
    });
    head.getCell(5).alignment = { vertical: "middle", horizontal: "right" };

    const border = { style: "thin", color: { argb: "FFE2E8F0" } };
    list.forEach((tx, i) => {
      const d = new Date(tx.created_at);
      const label = tx.label || LABELS[tx.type] || LABELS.expense;
      const amt = parseFloat(tx.amount) || 0;
      const signed = IN_TYPES.includes(tx.type) ? amt : -amt;
      const row = ws.addRow({
        date: new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())),
        time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
        type: label,
        desc: tx.description || label,
        amt: signed,
        ref: tx.reference || "",
      });
      row.getCell(1).numFmt = "dd mmm yyyy";
      row.getCell(1).alignment = { horizontal: "left" };
      row.getCell(2).alignment = { horizontal: "left" };
      row.getCell(5).numFmt = "+#,##0.00;-#,##0.00";
      row.getCell(5).font = { bold: true, color: { argb: signed >= 0 ? "FF16A34A" : "FFDC2626" } };
      row.eachCell((c) => {
        c.border = { bottom: border };
        if (i % 2 === 1) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      });
    });
    ws.autoFilter = { from: "A1", to: { row: 1, column: lastCol } };

    const s = summarise(list);
    const sm = wb.addWorksheet("Summary");
    sm.columns = [{ width: 24 }, { width: 24 }];
    sm.addRow(["Campus Connect Wallet Statement"]).font = { bold: true, size: 14 };
    sm.addRow(["Period", `${fmtDate(list[list.length - 1].created_at)} - ${fmtDate(list[0].created_at)}`]);
    sm.addRow(["Generated", new Date().toLocaleString("en-SG")]);
    sm.addRow([]);
    [["Transactions", s.count], ["Topped up", s.topup], ["Refunds", s.refund],
     ["Spent", -s.spent], ["Withdrawn", -s.withdrawn], ["Net change", s.net]].forEach(([k, v], i) => {
      const r = sm.addRow([k, v]);
      r.getCell(1).font = { bold: true };
      r.getCell(2).alignment = { horizontal: "right" };
      if (i > 0) r.getCell(2).numFmt = '"$"#,##0.00;[Red]-"$"#,##0.00';
    });

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const t = new Date();
    a.href = url;
    a.download = `campus-connect-statement-${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  window.ExportStatement = { open };
})();
