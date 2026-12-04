// Downloadable PDF reports (no libraries: a tiny PDF writer using the built-in Helvetica fonts).
// Amounts are written as "P1,000" (like the rest of the app) because the peso sign isn't in the standard PDF fonts.

const W = 595, H = 842, M = 48, BOTTOM = M + 24;
const VIOLET = [0.651, 0.42, 0.769], DEEP = [0.31, 0.153, 0.4], INK = [0.18, 0.04, 0.24], GREY = [0.45, 0.4, 0.5], ROW = [0.953, 0.918, 0.973], WHITE = [1, 1, 1];

// Everything is written as Latin-1, so anything outside it becomes "?" and the PDF special characters are escaped.
const enc = (t) => String(t ?? '').replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2026/g, '...')
  .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?').replace(/[\\()]/g, '\\$&');
// rough Helvetica text width (good enough for right-aligning numbers and trimming long names)
const tw = (t, size, bold) => [...String(t)].reduce((w, c) => w + (/[0-9]/.test(c) ? 0.556 : /[ ,.:;!'|/-]/.test(c) ? 0.28 : /[A-Z]/.test(c) ? 0.68 : /[mw]/.test(c) ? 0.8 : /[il]/.test(c) ? 0.24 : 0.52) * (bold ? 1.06 : 1) * size, 0);
const fit = (t, max, size, bold) => { let s = String(t ?? ''); if (tw(s, size, bold) <= max) return s; while (s.length > 1 && tw(s + '...', size, bold) > max) s = s.slice(0, -1); return s + '...'; };
export const peso = (n) => 'P' + Number(n || 0).toLocaleString('en-US');
const longDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '-');
const shortOf = (label) => (label ? new Date(label).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '-');   // "December 12, 2026" -> "Dec 12, 2026"
const dateOnly = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };

class Pdf {
  constructor(title) { this.title = title; this.pages = []; this.addPage(); }
  addPage() { this.cur = []; this.pages.push(this.cur); this.y = H - M; }
  need(h) { if (this.y - h < BOTTOM) { this.addPage(); return true; } return false; }
  text(t, x, y, { size = 10, bold = false, color = INK } = {}) { this.cur.push(`BT /F${bold ? 2 : 1} ${size} Tf ${color.join(' ')} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${enc(t)}) Tj ET`); }
  rect(x, y, w, h, color) { this.cur.push(`${color.join(' ')} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`); }
  rule(y, color = VIOLET) { this.cur.push(`${color.join(' ')} RG 0.6 w ${M} ${y} m ${W - M} ${y} l S`); }

  banner(sub) {
    this.rect(0, H - 86, W, 86, VIOLET);
    this.text('TurnSavings', M, H - 44, { size: 26, bold: true, color: WHITE });
    this.text(sub, M, H - 66, { size: 12, color: WHITE });
    this.text(`Generated ${longDate(new Date())}`, W - M - tw(`Generated ${longDate(new Date())}`, 9), H - 66, { size: 9, color: WHITE });
    this.y = H - 86 - 30;
  }
  heading(t) { this.need(40); this.text(t, M, this.y, { size: 13, bold: true, color: DEEP }); this.rule(this.y - 5); this.y -= 24; }
  pairs(rows, cols = 2) {   // [[label, value], ...] laid out in columns
    const colW = (W - 2 * M) / cols, per = Math.ceil(rows.length / cols);
    this.need(per * 17);
    rows.forEach(([k, v], i) => { const c = Math.floor(i / per), r = i % per, x = M + c * colW;
      this.text(k, x, this.y - r * 17, { size: 8.5, color: GREY }); this.text(fit(v, colW - 100, 10, true), x + 92, this.y - r * 17, { size: 10, bold: true }); });
    this.y -= per * 17 + 8;
  }
  table(cols, rows, { rowH = 20 } = {}) {   // cols: [{ label, w, right }]; a cell is a string or { text, sub, bold }
    const head = () => { this.rect(M, this.y - 14, W - 2 * M, 20, DEEP); let x = M;
      cols.forEach((c) => { const t = c.label, tx = c.right ? x + c.w - 6 - tw(t, 8.5, true) : x + 6; this.text(t, tx, this.y - 8, { size: 8.5, bold: true, color: WHITE }); x += c.w; }); this.y -= 20; };
    this.need(60); head();
    rows.forEach((row, i) => {
      if (this.need(rowH + 4)) head();
      if (i % 2 === 0) this.rect(M, this.y - rowH + 6, W - 2 * M, rowH, ROW);
      let x = M;
      cols.forEach((c, j) => { const cell = typeof row[j] === 'object' && row[j] !== null ? row[j] : { text: row[j] }, size = 9, avail = c.w - 12;
        const t = fit(cell.text, avail, size, cell.bold), tx = c.right ? x + c.w - 6 - tw(t, size, cell.bold) : x + 6, ty = cell.sub ? this.y - 4 : this.y - rowH / 2 - 0.5 + 6 - 3;
        this.text(t, tx, ty, { size, bold: cell.bold });
        if (cell.sub) this.text(fit(cell.sub, avail, 7.5), tx, ty - 10, { size: 7.5, color: GREY });
        x += c.w; });
      this.y -= rowH;
    });
    this.y -= 10;
  }
  note(t) { this.need(30); this.text(t, M, this.y, { size: 8.5, color: GREY }); this.y -= 22; }

  bytes() {
    const n = this.pages.length, objs = [];
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[2] = `<< /Type /Pages /Kids [${this.pages.map((_, i) => `${5 + 2 * i} 0 R`).join(' ')}] /Count ${n} >>`;
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    this.pages.forEach((ops, i) => {
      const foot = `BT /F1 8 Tf ${GREY.join(' ')} rg ${M} 30 Td (${enc(`TurnSavings - ${this.title}`)}) Tj ET BT /F1 8 Tf ${GREY.join(' ')} rg ${W - M - 46} 30 Td (Page ${i + 1} of ${n}) Tj ET`;
      const content = ops.join('\n') + '\n' + foot;
      objs[5 + 2 * i] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + 2 * i} 0 R >>`;
      objs[6 + 2 * i] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
    });
    let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const offs = [];
    for (let i = 1; i < objs.length; i++) { offs[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
    const xref = out.length;
    out += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + offs.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return Uint8Array.from(out, (c) => c.charCodeAt(0) & 255);
  }
}

// ---------- report for ONE finished paluwagan (data from GET /history/:id) ----------
export function lobbyReportBytes(l) {
  const pdf = new Pdf(`Report for ${l.name} (#${l.id})`), me = l.me, per = l.payment, n = l.members.length;
  pdf.banner('Paluwagan Report');
  pdf.text(l.name, M, pdf.y, { size: 22, bold: true, color: DEEP }); pdf.y -= 16;
  pdf.text(`Room ID #${l.id}  |  ${l.isPublic ? 'Public' : 'Private'}  |  Created by ${l.creator}`, M, pdf.y, { size: 9.5, color: GREY }); pdf.y -= 26;
  if (l.description) { pdf.text(fit(l.description, W - 2 * M, 9.5), M, pdf.y, { size: 9.5 }); pdf.y -= 24; }

  pdf.heading('Paluwagan summary');
  pdf.pairs([['Frequency', l.frequency], ['Contribution / turn', peso(per)], ['Members', String(n)], ['Payout / turn', peso(l.payout)],
    ['Date started', l.startLabel], ['Date ended', l.endDate], ['Status', 'Finished'], ['Deposit / member', peso(per)]]);

  if (me) {
    const paid = me.paidRounds, owed = me.owedRounds;
    pdf.heading('Your summary');
    pdf.pairs([['Your turn', `#${me.position} of ${n}`], ['Payout date', dateOnly(me.payoutDate)], ['Payout received', peso(l.payout)],
      ['Turns you paid', `${paid} of ${owed}`], ['Total you paid', peso(paid * per)], ['Deposit (refundable)', peso(per)]]);
    if (paid < owed) pdf.note(`You have ${owed - paid} turn${owed - paid === 1 ? '' : 's'} not marked as paid in the app.`);
  }

  pdf.heading('Order of payout');
  pdf.table([{ label: '#', w: 34 }, { label: 'Member', w: 205 }, { label: 'Payout date', w: 100 }, { label: 'Payments marked paid', w: 100, right: true }, { label: 'Amount', w: 60, right: true }],
    l.order.map((o) => [String(o.position), { text: o.name + (me && o.userId === me.userId ? '  (you)' : ''), bold: !!(me && o.userId === me.userId) }, dateOnly(o.payoutDate), `${o.paid} / ${Math.max(0, n - 1)}`, peso(o.paid * per)]));
  pdf.note('"Payments marked paid" counts members who pressed "I paid" for that turn in TurnSavings.');
  return pdf.bytes();
}

// ---------- report for the whole profile (data from GET /me + GET /history) ----------
export function historyReportBytes(me, hist) {
  const pdf = new Pdf(`Paluwagan history of ${me.name}`);
  pdf.banner('Paluwagan History Report');
  pdf.text(me.name, M, pdf.y, { size: 22, bold: true, color: DEEP }); pdf.y -= 16;
  pdf.text(me.email, M, pdf.y, { size: 9.5, color: GREY }); pdf.y -= 26;

  const received = hist.reduce((s, h) => s + (h.me ? h.payout : 0), 0), paid = hist.reduce((s, h) => s + (h.me ? h.me.paidRounds * h.payment : 0), 0);
  pdf.heading('Account');
  pdf.pairs([['Age', me.age ?? '-'], ['Gender', me.gender || '-'], ['Birthdate', me.birthdate || '-'], ['Address', me.address || '-']]);
  pdf.heading('Totals');
  pdf.pairs([['Paluwagan done', String(hist.length)], ['Payouts received', peso(received)], ['Contributions paid', peso(paid)], ['Created by you', String(hist.filter((h) => h.wasCreator).length)]]);

  pdf.heading('Finished paluwagan');
  if (!hist.length) pdf.note('No finished paluwagan yet.');
  else pdf.table([{ label: 'Paluwagan', w: 150 }, { label: 'Started', w: 76 }, { label: 'Ended', w: 76 }, { label: 'Turn', w: 36, right: true }, { label: 'Payout', w: 66, right: true }, { label: 'Paid turns', w: 95, right: true }],
    hist.map((h) => [{ text: h.name, bold: true, sub: `#${h.id}  |  ${h.frequency}  |  ${h.wasCreator ? 'Creator' : 'Member'}` }, shortOf(h.started), shortOf(h.ended),
      h.me ? `#${h.me.position}` : '-', peso(h.payout), h.me ? `${h.me.paidRounds} / ${h.me.owedRounds}` : '-']), { rowH: 28 });
  return pdf.bytes();
}
// ---------- admin audit log report (rows from GET /admin/audit) ----------
export function auditReportBytes(rows, query = '') {
  const pdf = new Pdf('Audit log');
  pdf.banner('Audit Log Report');
  pdf.text(`${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}${query ? `  |  filter: "${query}"` : ''}`, M, pdf.y, { size: 9.5, color: GREY }); pdf.y -= 22;
  const stamp = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  if (!rows.length) pdf.note('No entries.');
  else pdf.table([{ label: 'When', w: 96 }, { label: 'Who', w: 112 }, { label: 'Action', w: 92 }, { label: 'Target', w: 66 }, { label: 'Details', w: 133 }],
    rows.map((r) => [stamp(r.created_at), r.actor_email || '-', { text: r.action, bold: true }, `${r.target_type || ''} ${r.target_id ? '#' + r.target_id : ''}`.trim() || '-',
      r.details ? JSON.stringify(r.details).replace(/[{}"]/g, '') : '']));
  return pdf.bytes();
}
export const slug = (t) => String(t || 'report').normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'report';
export function downloadPdf(bytes, filename) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1e4);
}
export const downloadLobbyReport = (l) => downloadPdf(lobbyReportBytes(l), `TurnSavings-${slug(l.name)}-${l.id}.pdf`);
export const downloadHistoryReport = (me, hist) => downloadPdf(historyReportBytes(me, hist), `TurnSavings-history-${slug(me.name)}.pdf`);
export const downloadAuditReport = (rows, query) => downloadPdf(auditReportBytes(rows, query), `TurnSavings-audit-log-${new Date().toISOString().slice(0, 10)}.pdf`);