import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import { tr } from './i18n';
import type { VietnamTaxProfile, VietnamTaxReport } from './vietnam-tax';

const [width, height] = PageSizes.A4;
const left = 38;
const right = width - left;
const accent = rgb(0.04, 0.38, 0.48);
const ink = rgb(0.08, 0.19, 0.24);
const muted = '#4c6572';
const pale = rgb(0.92, 0.96, 0.97);
const number = new Intl.NumberFormat('vi-VN');
const taxpayerName = { company: 'Doanh nghiệp', household: 'Hộ kinh doanh', individual: 'Cá nhân kinh doanh' };
const rowsPerPage = 28;

export async function createVietnamTaxPdf(report: VietnamTaxReport, profile: VietnamTaxProfile, scope: string, today: string) {
  const pdf = await PDFDocument.create();
  pdf.setCreator('SAAT Business Mobile');
  pdf.setTitle('Báo cáo doanh thu bán hàng SAAT');
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const period = report.start + ' — ' + report.end;
  const pageCount = 1 + Math.ceil(report.machines.length / rowsPerPage);

  function frame(title: string, index: number) {
    const page = pdf.addPage(PageSizes.A4);
    // The browser shapes Vietnamese glyphs for labels. Amounts and machine IDs remain searchable PDF text.
    const canvas = document.createElement('canvas');
    const ratio = 2;
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('Could not render Vietnamese report labels');
    pen.scale(ratio, ratio);

    function label(value: string, x: number, y: number, size = 10, weight = 400, color = '#142f3d', maxWidth = right - x) {
      pen!.font = `${weight} ${size}px Arial, sans-serif`;
      pen!.fillStyle = color;
      pen!.fillText(value, x, y, maxWidth);
    }

    function identity(value: string, x: number, y: number, maxWidth: number) {
      pen!.font = '600 10px Arial, sans-serif';
      const words = value.trim().split(/\s+/);
      let first = '';
      while (words.length && pen!.measureText((first + ' ' + words[0]).trim()).width <= maxWidth) {
        first = (first + ' ' + words.shift()).trim();
      }
      label(first || words.splice(0, 1).join(''), x, y, 10, 600, '#142f3d', maxWidth);
      if (words.length) label(words.join(' '), x, y + 13, 10, 600, '#142f3d', maxWidth);
    }

    function value(text: string, x: number, top: number, alignRight = false, strong = false, size = 10) {
      const face = strong ? bold : font;
      page.drawText(text, { x: alignRight ? x - face.widthOfTextAtSize(text, size) : x, y: height - top, font: face, size, color: ink });
    }

    function band(top: number, size: number) {
      page.drawRectangle({ x: left, y: height - top - size, width: right - left, height: size, color: pale });
    }

    function rule(top: number) {
      page.drawLine({ start: { x: left, y: height - top }, end: { x: right, y: height - top }, thickness: 0.6, color: pale });
    }

    page.drawRectangle({ x: 0, y: height - 8, width, height: 8, color: accent });
    label('SAAT BUSINESS', left, 43, 11, 700, '#08708a');
    label('DỮ LIỆU MÔ PHỎNG', right - 119, 43, 10, 700, '#913d25');
    label(title, left, 79, 22, 700);
    label('Kỳ báo cáo', left, 101, 10, 600, muted);
    label(period, left + 68, 101);
    value('VND  |  UTC+07:00', right, 101, true, false, 9);
    rule(788);
    label('Nguồn dữ liệu  Giao dịch mô phỏng của SAAT', left, 805, 9, 400, muted);
    value(`${index} / ${pageCount}`, right, 805, true, false, 9);
    return { label, identity, value, band, rule, async finish() {
      const image = await pdf.embedPng(canvas.toDataURL());
      page.drawImage(image, { x: 0, y: 0, width, height });
    } };
  }

  const cover = frame('Báo cáo doanh thu bán hàng', 1);
  cover.band(118, 170);
  cover.label('THÔNG TIN NGƯỜI NỘP THUẾ', left + 12, 139, 10, 700);
  const fields = [
    ['Loại đăng ký', taxpayerName[profile.type]], ['Tên đăng ký', profile.name],
    ['Mã số thuế / số định danh', profile.taxId], ['Địa chỉ đăng ký', profile.address],
    ['Phạm vi báo cáo', scope], ['Ngày lập', today],
  ];
  const fieldY = [159, 177, 208, 226, 257, 275];
  fields.forEach(([name, text], index) => {
    const y = fieldY[index];
    cover.label(name, left + 12, y, 9, 400, muted);
    if (index === 2) cover.value(text, left + 144, y);
    else if (index === 1 || index === 3) cover.identity(text, left + 144, y, right - left - 156);
    else cover.label(text, left + 144, y, 10, 600, '#142f3d', right - left - 156);
  });

  cover.label('Tổng hợp doanh thu', left, 303, 15, 700);
  const metrics: [string, number][] = [
    ['Doanh thu ghi nhận', report.summary.gross], ['Tiền mặt', report.summary.cash],
    ['Thanh toán điện tử', report.summary.digital], ['Số giao dịch', report.summary.count],
  ];
  metrics.forEach(([name, amount], index) => {
    const y = 327 + index * 20;
    cover.label(name, left, y, 11, index === 0 ? 700 : 400);
    cover.value(number.format(amount), right, y, true, index === 0, 11);
  });

  const columns = [left + 8, 314, 399, 489, right - 8];
  function salesTable(page: ReturnType<typeof frame>, firstColumn: string, rows: {
    name: string; product?: string; gross: number; cash: number; digital: number; count: number;
  }[], top: number) {
    page.band(top - 15, 21);
    [firstColumn, 'Doanh thu', 'Tiền mặt', 'Điện tử', 'Giao dịch'].forEach((text, index) => {
      page.label(text, index === 0 ? columns[index] : columns[index] - 42, top, 9, 700);
    });
    rows.forEach(({ name, product, gross, cash, digital, count }, index) => {
      const y = top + 22 + index * 20;
      if (product) {
        page.value(name, columns[0], y, false, true, 9);
        page.label(product, columns[0] + 110, y, 9);
      } else page.label(name, columns[0], y, 10);
      [gross, cash, digital, count].forEach((amount, column) => page.value(number.format(amount), columns[column + 1], y, true, false, 9));
      page.rule(y + 5);
    });
  }

  cover.label('Doanh thu theo nhóm sản phẩm', left, 423, 15, 700);
  salesTable(cover, 'Nhóm sản phẩm', report.products.map(item => ({ ...item, name: tr('vi', item.kind) })), 447);
  cover.label('Báo cáo hỗ trợ chuẩn bị kê khai. Các số liệu thể hiện doanh thu ghi nhận trên SAAT.', left, 660, 10, 400, muted);
  cover.label('Dữ liệu địa điểm dựa trên các máy hiện được gán. Xem chi tiết giao dịch trong tệp CSV.', left, 678, 10, 400, muted);
  cover.label('Tiền thanh toán điện tử chuyển thẳng vào tài khoản ngân hàng của chủ máy.', left, 696, 10, 400, muted);
  if (!report.entries.length) cover.label('Không có giao dịch SAAT ghi nhận trong kỳ đã chọn.', left, 718, 10, 600);
  await cover.finish();

  for (let offset = 0; offset < report.machines.length; offset += rowsPerPage) {
    const page = frame('Doanh thu theo máy', 2 + offset / rowsPerPage);
    salesTable(page, 'Mã máy / Nhóm sản phẩm', report.machines.slice(offset, offset + rowsPerPage)
      .map(item => ({ ...item, name: item.machine.id, product: tr('vi', item.machine.kind) })), 133);
    await page.finish();
  }
  return pdf.save();
}
