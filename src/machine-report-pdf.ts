import { PDFDocument, PageSizes, StandardFonts, rgb, type PDFPage } from 'pdf-lib';
import { total } from './data.ts';
import { monthlyMachineSales } from './machine-sales.ts';
import type { Machine, Transaction } from './models.ts';
import { downloadFile } from './download.ts';

interface MachineReport {
  machine: Machine;
  rows: Transaction[];
  start: string;
  end: string;
  today: string;
  business: string;
  owner: string;
  country: string;
  directBankPayments?: boolean;
}

const ink = rgb(0.08, 0.19, 0.24);
const muted = rgb(0.28, 0.38, 0.43);
const accent = rgb(0.04, 0.38, 0.48);
const pale = rgb(0.93, 0.97, 0.98);
const warning = rgb(0.59, 0.18, 0.11);
const [width, height] = PageSizes.A4;
const left = 42;
const right = width - left;
const rowsPerPage = 37;

export async function createMachineReport({ machine, rows, start, end, today, business, owner, country, directBankPayments = false }: MachineReport) {
  const pdf = await PDFDocument.create();
  pdf.setTitle('SAAT Machine Sales Report - ' + machine.id);
  pdf.setCreator('SAAT Business Mobile');
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const currency = machine.currency;
  const isUsd = currency === 'USD';
  const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const amounts = new Intl.NumberFormat('en-US', { minimumFractionDigits: isUsd ? 2 : 0, maximumFractionDigits: isUsd ? 2 : 0 });
  const money = (amount: number) => amounts.format(isUsd ? amount / 100 : amount);
  const sums = total(rows);
  const period = start + ' to ' + end;

  function write(page: PDFPage, value: string, x: number, top: number, options: {
    size?: number; strong?: boolean; alignRight?: boolean; color?: typeof ink;
  } = {}) {
    const { size = 10, strong = false, alignRight = false, color = ink } = options;
    const style = strong ? bold : font;
    page.drawText(value, { x: alignRight ? x - style.widthOfTextAtSize(value, size) : x, y: height - top, size, font: style, color });
  }

  async function identity(page: PDFPage, label: string, value: string, top: number) {
    write(page, label, left + 14, top, { color: muted });
    const text = value.trim().replace(/\s+/g, ' ');
    const x = left + 124;
    const maxWidth = right - x - 14;
    let fitted: number;
    try {
      fitted = font.widthOfTextAtSize(text, 11);
    } catch {
      // Use browser font shaping for names outside Helvetica's character set.
      const fontStyle = '32px Arial, "Noto Sans Khmer", sans-serif';
      await document.fonts.load(fontStyle, text);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not render report identity');
      ctx.font = fontStyle;
      canvas.width = Math.ceil(ctx.measureText(text).width) + 8;
      canvas.height = 57;
      ctx.font = fontStyle;
      ctx.fillStyle = '#142f3d';
      ctx.fillText(text, 2, 42);
      const image = await pdf.embedPng(canvas.toDataURL());
      const scale = Math.min(0.344, maxWidth / canvas.width);
      page.drawImage(image, { x, y: height - top - 15 * scale, width: canvas.width * scale, height: canvas.height * scale });
      return;
    }
    write(page, text, x, top, { size: Math.min(11, 11 * maxWidth / Math.max(1, fitted)) });
  }

  function frame(title: string, subtitle: string) {
    const page = pdf.addPage(PageSizes.A4);
    write(page, 'SAAT BUSINESS', left, 47, { size: 12, strong: true, color: accent });
    write(page, 'DEMO DATA', right, 47, { size: 10, strong: true, alignRight: true, color: warning });
    write(page, title, left, 82, { size: 23, strong: true });
    write(page, subtitle, left, 102, { color: muted });
    return page;
  }

  function tableRow(page: PDFPage, values: string[], positions: number[], top: number, rightFrom: number, header = false) {
    if (header) page.drawRectangle({ x: left, y: height - top - 6, width: right - left, height: 20, color: pale });
    else page.drawLine({ start: { x: left, y: height - top - 6 }, end: { x: right, y: height - top - 6 }, thickness: 0.35, color: pale });
    values.forEach((value, index) => write(page, value, positions[index], top, { size: 9, strong: header, alignRight: index >= rightFrom }));
  }

  const cover = frame('Machine sales report', period + '  |  Currency ' + currency + '  |  UTC+07:00');
  cover.drawRectangle({ x: left, y: height - 228, width: right - left, height: 107, color: pale });
  await identity(cover, 'Business', business || 'SAAT Business', 143);
  await identity(cover, 'Account owner', owner || 'Demo account', 164);
  await identity(cover, 'Machine', machine.name + ' (' + machine.id + ')', 185);
  await identity(cover, 'Country / generated', country + ' / ' + today, 206);

  write(cover, 'Sales summary', left, 264, { size: 15, strong: true });
  const summary: [string, string][] = [
    ['Gross sales', money(sums.gross)], ['Cash sales', money(sums.cash)], ['Digital payments', money(sums.digital)],
  ];
  if (!directBankPayments) summary.push(['Owner earnings', money(sums.owner)]);
  summary.push(['Transactions', number.format(sums.count)]);
  if (machine.kind === 'water') summary.push(['Water sold (litres)', number.format(rows.reduce((sum, row) => sum + row.quantity, 0))]);
  summary.forEach(([label, value], index) => {
    const top = 290 + index * 20;
    write(cover, label, left, top, { strong: index === 0 });
    write(cover, value, right - 6, top, { alignRight: true, strong: index === 0 });
  });

  write(cover, 'Monthly breakdown', left, 435, { size: 15, strong: true });
  const ownerColumn = directBankPayments ? [] : ['Owner'];
  const monthColumns = [left + 8, 225, 311, 404, ...(directBankPayments ? [] : [488]), right - 8];
  tableRow(cover, ['Month', 'Gross', 'Cash', 'Digital', ...ownerColumn, 'Count'], monthColumns, 460, 1, true);
  monthlyMachineSales(rows, start, end).forEach((month, index) => {
    tableRow(cover, [month.month.slice(0, 7), money(month.gross), money(month.cash), money(month.digital),
      ...(directBankPayments ? [] : [money(month.owner)]), number.format(month.count)],
      monthColumns, 482 + index * 19, 1);
  });
  write(cover, rows.length ? 'The following pages list every transaction in this report.' : 'No transactions were recorded for this period.', left, 620, { color: muted });
  write(cover, 'Illustrative report generated from simulated transactions.', left, 641, { color: warning });
  if (directBankPayments) write(cover, 'Digital payments go directly to the owner\'s bank account.', left, 662, { color: muted });

  const transactionColumns = [left + 8, 128, 178, 319, 403, ...(directBankPayments ? [] : [480]), right - 8];
  for (let offset = 0; offset < rows.length; offset += rowsPerPage) {
    const page = frame('Transaction detail', machine.id + '  |  ' + period + '  |  Currency ' + currency);
    tableRow(page, ['Date', 'Time', 'Transaction ID', 'Method', machine.kind === 'water' ? 'Litres' : 'Qty', 'Gross', ...ownerColumn],
      transactionColumns, 128, 4, true);
    rows.slice(offset, offset + rowsPerPage).forEach((row, index) => {
      tableRow(page, [row.day, row.time, row.id, row.payment === 'cash' ? 'Cash' : 'Digital', number.format(row.quantity), money(row.gross),
        ...(directBankPayments ? [] : [money(row.owner)])],
        transactionColumns, 148 + index * 17, 4);
    });
  }

  const pages = pdf.getPages();
  pages.forEach((page, index) => {
    write(page, machine.id + '  |  SAAT Business demo', left, 806, { size: 9, color: muted });
    write(page, `Page ${index + 1} of ${pages.length}`, right, 806, { size: 9, color: muted, alignRight: true });
  });
  return pdf.save();
}

export async function downloadMachineReport(report: MachineReport) {
  const bytes = await createMachineReport(report);
  downloadFile(new Uint8Array(bytes), 'application/pdf', `SAAT-${report.machine.id}-Sales-${report.start}-to-${report.end}.pdf`);
}
