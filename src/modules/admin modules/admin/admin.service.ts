import bcrypt from 'bcrypt';
import ExcelJS from 'exceljs';
import type { Request, Response } from 'express';
import PDFDocument from 'pdfkit';
import { getClearCookieOptions } from '../../../config/session.js';
import { ERROR_MESSAGES } from '../../../shared/constants/errorMessages.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { getDateRangeFromFilter } from '../../../shared/utils/salesReport.js';
import { adminRepository } from './admin.repository.js';
import type {
  AdminLoginBody,
  DashboardQuery,
  SalesReportQuery,
} from './admin.types.js';

export const pageError = async (_req: Request, res: Response): Promise<void> => {
  sendApiResponse(res, 'admin-error');
};

export const getLogin = async (req: Request, res: Response): Promise<void> => {
  if (req.session.admin) {
    sendApiRedirect(req, res, '/admin');
    return;
  }
  sendApiResponse(res, 'admin-login', { message: null });
};

export const postLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body as Partial<AdminLoginBody>;
    if (!email || !password) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: ERROR_MESSAGES.VALIDATION.REQUIRED_FIELDS,
      });
      return;
    }

    const admin = await adminRepository.findAdminByEmail(email);

    if (!admin) {
      sendApiResponse(
        res,
        'admin-login',
        { message: ERROR_MESSAGES.AUTH.ADMIN_NOT_FOUND },
        HttpStatus.UNAUTHORIZED,
      );
      return;
    }

    if (!admin.password) {
      res.status(HttpStatus.UNAUTHORIZED).json({
        success: false,
        message: ERROR_MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
      return;
    }

    const passwordMatch = await bcrypt.compare(password, admin.password);
    if (!passwordMatch) {
      res.status(HttpStatus.UNAUTHORIZED).json({
        success: false,
        message: ERROR_MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
      return;
    }

    req.session.admin = true;
    req.session.adminData = { _id: admin._id };

    res.status(HttpStatus.OK).json({
      success: true,
    });
  } catch {
    sendApiRedirect(req, res, '/pageerror', HttpStatus.NOT_FOUND);
  }
};

export const getDashboard = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.session.admin) {
      sendApiRedirect(req, res, '/admin/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const { filter, start, end, page = '1' } = req.query as DashboardQuery;

    const limit = 10;
    const currentPage = Number(page) || 1;
    const skip = (currentPage - 1) * limit;

    const { fromDate, toDate } = getDateRangeFromFilter(filter, start, end);

    const [
      totalCustomers,
      completedOrdersCount,
      lifetimeSales,
      filtered,
      salesByDate,
      topProducts,
      topCategories,
      topPaymentMethod,
      salesTableAgg,
      refundAmount,
    ] = await Promise.all([
      adminRepository.countActiveCustomers(),
      adminRepository.countCompletedOrders(),
      adminRepository.getLifetimeSales(toDate),
      adminRepository.getFilteredSalesSummary(fromDate, toDate),
      adminRepository.getSalesByMonth(fromDate, toDate),
      adminRepository.getTopProducts(5),
      adminRepository.getTopCategories(3),
      adminRepository.getTopPaymentMethod(),
      adminRepository.getSalesTableRows(fromDate, toDate, false, true),
      adminRepository.getRefundAmount(fromDate, toDate),
    ]);

    const lifetime = {
      totalOrders: completedOrdersCount,
      totalSales: lifetimeSales.totalSales,
      totalDiscount: lifetimeSales.totalDiscount,
    };

    const chartLabels = salesByDate.map((d) => d._id);
    const chartValues = salesByDate.map((d) => d.total);

    const totalRows = salesTableAgg.length;
    const totalPages = Math.ceil(totalRows / limit);
    const paginatedSales = salesTableAgg.slice(skip, skip + limit);

    sendApiResponse(res, 'dashboard', {
      totalCustomers,
      lifetime,
      filtered,
      filter,
      start,
      end,
      chartLabels,
      chartValues,
      topProducts,
      topCategories,
      topPaymentMethod,
      salesMeta: {
        fromDate,
        toDate,
        generatedAt: new Date(),
      },
      salesSummary: {
        orders: filtered.ordersCount,
        totalSales: filtered.orderAmount,
        totalDiscount: filtered.discountAmount,
        refundAmount,
      },
      salesRows: paginatedSales,
      pagination: {
        current: currentPage,
        total: totalPages,
        limit,
      },
    });
  } catch (error) {
    console.error('Dashboard Error:', error);
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const postLogout = (req: Request, res: Response): void => {
  try {
    req.session.destroy((err: unknown) => {
      if (err) {
        console.error('Admin logout destroy error:', err);
        sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
        return;
      }
      res.clearCookie('admin.sid', getClearCookieOptions());
      sendApiRedirect(req, res, '/admin/login');
    });
  } catch (error) {
    console.log('Admin Logout error', error);
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

const formatReportCurrency = (amount: number): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  const prefix = safe < 0 ? '-Rs. ' : 'Rs. ';
  return `${prefix}${Math.abs(safe).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatReportDate = (value: Date | string): string =>
  new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

const getFilterDisplayName = (filter?: string): string => {
  switch (filter) {
    case 'today':
      return 'Today';
    case 'week':
      return 'Last 7 Days';
    case 'month':
      return 'This Month';
    case 'year':
      return 'This Year';
    case 'custom':
      return 'Custom Range';
    default:
      return 'This Month';
  }
};

const getReportStatusStyle = (status: string): { label: string; color: string; bg: string } => {
  switch (status.toLowerCase()) {
    case 'delivered':
      return { label: 'Delivered', color: '#15803D', bg: '#DCFCE7' };
    case 'shipped':
      return { label: 'Shipped', color: '#6D28D9', bg: '#EDE9FE' };
    case 'ordered':
    case 'placed':
      return { label: 'Ordered', color: '#1D4ED8', bg: '#DBEAFE' };
    case 'returned':
      return { label: 'Returned', color: '#B45309', bg: '#FEF3C7' };
    case 'cancelled':
      return { label: 'Cancelled', color: '#B91C1C', bg: '#FEE2E2' };
    default:
      return { label: status || 'Processing', color: '#475569', bg: '#F1F5F9' };
  }
};

export const salesReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { filter, start, end } = req.query as SalesReportQuery;
    const { fromDate, toDate } = getDateRangeFromFilter(filter, start, end);

    const salesData = await adminRepository.getSalesTableRows(fromDate, toDate, true, true);

    const uniqueOrders = new Set(salesData.map((s) => s.orderId)).size;
    const totalSales = salesData
      .filter((s) => s.amount > 0)
      .reduce((sum, s) => sum + s.amount, 0);
    const refundAmount = salesData
      .filter((s) => s.amount < 0)
      .reduce((sum, s) => sum + Math.abs(s.amount), 0);
    const netRevenue = totalSales - refundAmount;
    const cancelledCount = salesData.filter((s) => s.status === 'cancelled').length;
    const returnedCount = salesData.filter((s) => s.status === 'returned').length;
    const totalDiscount = salesData.reduce((sum, s) => sum + (s.discount || 0), 0);

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 40, bottom: 52, left: 40, right: 40 },
      bufferPages: true,
    });
    const pageWidth = doc.page.width;
    const contentLeft = 40;
    const contentWidth = pageWidth - 80;
    const contentRight = contentLeft + contentWidth;

    const palette = {
      navy: '#1E293B',
      accent: '#4F46E5',
      textDark: '#0F172A',
      textMuted: '#475569',
      textLight: '#64748B',
      border: '#CBD5E1',
      divider: '#E2E8F0',
      surface: '#F8FAFC',
      accentSoft: '#EEF2FF',
    };

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=sales-report.pdf');

    doc.pipe(res);

    // Header Banner
    doc.rect(0, 0, pageWidth, 82).fill(palette.navy);
    doc.rect(0, 82, pageWidth, 3).fill(palette.accent);

    doc.roundedRect(contentLeft, 20, 40, 40, 8).fill(palette.accent);
    doc.font('Helvetica-Bold').fontSize(15).fillColor('#FFFFFF').text('RN', contentLeft, 33, {
      width: 40,
      align: 'center',
    });
    doc.font('Helvetica-Bold').fontSize(19).fillColor('#FFFFFF').text('READNEST', 92, 23);
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#CBD5E1')
      .text('Digital Book Store  |  Sales & Revenue Statement', 92, 46);

    doc
      .font('Helvetica-Bold')
      .fontSize(17)
      .fillColor('#FFFFFF')
      .text('SALES REPORT', contentLeft, 23, { width: contentWidth, align: 'right' });
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#C7D2FE')
      .text(getFilterDisplayName(filter), contentLeft, 46, {
        width: contentWidth,
        align: 'right',
      });

    // Metadata Bar
    const metaY = 100;
    doc
      .roundedRect(contentLeft, metaY, contentWidth, 38, 6)
      .fillAndStroke(palette.surface, palette.divider);

    const periodLabel = `${formatReportDate(fromDate)}  to  ${formatReportDate(toDate)}`;
    const generatedLabel = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor(palette.textLight)
      .text('REPORTING PERIOD', contentLeft + 12, metaY + 8)
      .text('FILTER MODE', contentLeft + 245, metaY + 8)
      .text('GENERATED ON', contentLeft + 365, metaY + 8);

    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(palette.textDark)
      .text(periodLabel, contentLeft + 12, metaY + 20, { width: 225 })
      .text(getFilterDisplayName(filter), contentLeft + 245, metaY + 20, { width: 112 })
      .text(generatedLabel, contentLeft + 365, metaY + 20, { width: 140 });

    // Executive Summary KPI Cards (2 rows x 3 cards)
    const kpiTop = metaY + 52;
    const cardGap = 10;
    const cardWidth = (contentWidth - cardGap * 2) / 3;
    const cardHeight = 48;

    const kpiCards = [
      {
        label: 'TOTAL ORDERS',
        value: String(uniqueOrders),
        color: palette.textDark,
        bg: '#FFFFFF',
        border: palette.border,
      },
      {
        label: 'GROSS SALES',
        value: formatReportCurrency(totalSales),
        color: palette.navy,
        bg: '#FFFFFF',
        border: palette.border,
      },
      {
        label: 'NET REVENUE',
        value: formatReportCurrency(netRevenue),
        color: '#15803D',
        bg: '#F0FDF4',
        border: '#BBF7D0',
      },
      {
        label: 'TOTAL DISCOUNTS',
        value: formatReportCurrency(totalDiscount),
        color: '#4338CA',
        bg: '#FFFFFF',
        border: palette.border,
      },
      {
        label: 'REFUNDS / DEDUCTIONS',
        value: formatReportCurrency(-refundAmount),
        color: '#B91C1C',
        bg: '#FEF2F2',
        border: '#FECACA',
      },
      {
        label: 'CANCELLED / RETURNED',
        value: `${cancelledCount} Cancelled  |  ${returnedCount} Returned`,
        color: '#B45309',
        bg: '#FFFBEB',
        border: '#FDE68A',
      },
    ];

    kpiCards.forEach((card, idx) => {
      const colIdx = idx % 3;
      const rowIdx = Math.floor(idx / 3);
      const cx = contentLeft + colIdx * (cardWidth + cardGap);
      const cy = kpiTop + rowIdx * (cardHeight + 10);

      doc.roundedRect(cx, cy, cardWidth, cardHeight, 6).fillAndStroke(card.bg, card.border);
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor(palette.textLight)
        .text(card.label, cx + 10, cy + 9, { width: cardWidth - 20 });
      doc
        .font('Helvetica-Bold')
        .fontSize(idx === 5 ? 9.5 : 11.5)
        .fillColor(card.color)
        .text(card.value, cx + 10, cy + 23, { width: cardWidth - 20 });
    });

    // Transaction Breakdown Section Header
    let y = kpiTop + cardHeight * 2 + 28;
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor(palette.navy)
      .text('Transaction Breakdown', contentLeft, y);
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(palette.textLight)
      .text(`${salesData.length} line item(s)`, contentLeft, y + 2, {
        width: contentWidth,
        align: 'right',
      });

    y += 18;

    const cols = {
      no: { x: contentLeft + 6, w: 22 },
      orderId: { x: contentLeft + 30, w: 66 },
      user: { x: contentLeft + 100, w: 74 },
      product: { x: contentLeft + 178, w: 112 },
      qty: { x: contentLeft + 294, w: 24 },
      status: { x: contentLeft + 322, w: 58 },
      date: { x: contentLeft + 384, w: 56 },
      amount: { x: contentLeft + 442, w: 67 },
    };

    const drawTableHeader = (headerY: number): void => {
      doc.roundedRect(contentLeft, headerY, contentWidth, 24, 4).fill(palette.navy);
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor('#FFFFFF')
        .text('#', cols.no.x, headerY + 8, { width: cols.no.w, align: 'center' })
        .text('Order ID', cols.orderId.x, headerY + 8, { width: cols.orderId.w })
        .text('Customer', cols.user.x, headerY + 8, { width: cols.user.w })
        .text('Product', cols.product.x, headerY + 8, { width: cols.product.w })
        .text('Qty', cols.qty.x, headerY + 8, { width: cols.qty.w, align: 'center' })
        .text('Status', cols.status.x, headerY + 8, { width: cols.status.w, align: 'center' })
        .text('Date', cols.date.x, headerY + 8, { width: cols.date.w })
        .text('Amount', cols.amount.x, headerY + 8, { width: cols.amount.w, align: 'right' });
    };

    drawTableHeader(y);
    y += 26;

    if (!salesData.length) {
      doc
        .roundedRect(contentLeft, y + 6, contentWidth, 46, 6)
        .fillAndStroke(palette.surface, palette.divider);
      doc
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .fillColor(palette.textMuted)
        .text('No transactions found for the selected reporting period.', contentLeft, y + 23, {
          width: contentWidth,
          align: 'center',
        });
      y += 60;
    } else {
      salesData.forEach((item, index) => {
        const orderLabel = item.orderId || '-';
        const userLabel = item.username || 'Customer';
        const productLabel = item.product || 'Book';

        doc.font('Helvetica').fontSize(8.5);
        const hOrder = doc.heightOfString(orderLabel, { width: cols.orderId.w });
        const hUser = doc.heightOfString(userLabel, { width: cols.user.w });
        doc.font('Helvetica-Bold').fontSize(8.5);
        const hProduct = doc.heightOfString(productLabel, { width: cols.product.w });
        const rowHeight = Math.max(hOrder, hUser, hProduct, 12) + 14;

        if (y + rowHeight > doc.page.height - 64) {
          doc.addPage();
          y = 44;
          drawTableHeader(y);
          y += 26;
        }

        if (index % 2 === 1) {
          doc.rect(contentLeft, y, contentWidth, rowHeight).fill(palette.surface);
        }

        const statusMeta = getReportStatusStyle(item.status);
        const textY = y + 7;

        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor(palette.textLight)
          .text(String(index + 1), cols.no.x, textY, { width: cols.no.w, align: 'center' })
          .fillColor(palette.textDark)
          .text(orderLabel, cols.orderId.x, textY, { width: cols.orderId.w })
          .text(userLabel, cols.user.x, textY, { width: cols.user.w })
          .font('Helvetica-Bold')
          .text(productLabel, cols.product.x, textY, { width: cols.product.w })
          .font('Helvetica')
          .fillColor(palette.textMuted)
          .text(String(item.quantity), cols.qty.x, textY, { width: cols.qty.w, align: 'center' })
          .text(formatReportDate(item.date), cols.date.x, textY, { width: cols.date.w });

        doc.roundedRect(cols.status.x + 1, y + 5, cols.status.w - 2, 15, 4).fill(statusMeta.bg);
        doc
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .fillColor(statusMeta.color)
          .text(statusMeta.label, cols.status.x + 1, y + 9, {
            width: cols.status.w - 2,
            align: 'center',
          });

        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor(item.amount < 0 ? '#B91C1C' : palette.navy)
          .text(formatReportCurrency(item.amount), cols.amount.x, textY, {
            width: cols.amount.w,
            align: 'right',
          });

        doc
          .moveTo(contentLeft, y + rowHeight)
          .lineTo(contentRight, y + rowHeight)
          .lineWidth(0.6)
          .strokeColor(palette.divider)
          .stroke();

        y += rowHeight;
      });

      // Totals Row
      if (y + 34 > doc.page.height - 60) {
        doc.addPage();
        y = 44;
      }
      doc.rect(contentLeft, y + 4, contentWidth, 26).fill(palette.accentSoft);
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(palette.navy)
        .text('Net Realized Revenue', contentLeft + 12, y + 12);
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(palette.accent)
        .text(formatReportCurrency(netRevenue), cols.amount.x - 40, y + 12, {
          width: cols.amount.w + 40,
          align: 'right',
        });
    }

    // Stamp consistent footer on all pages without triggering PDFKit bottom-margin page breaks
    const pageRange = doc.bufferedPageRange();
    const totalPages = pageRange.count;
    for (let i = 0; i < totalPages; i += 1) {
      doc.switchToPage(i);
      const savedBottomMargin = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      const footerY = doc.page.height - 42;
      doc
        .moveTo(contentLeft, footerY)
        .lineTo(contentRight, footerY)
        .lineWidth(0.75)
        .strokeColor(palette.divider)
        .stroke();
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(palette.textLight)
        .text('ReadNest Sales Report  |  Internal Financial Summary', contentLeft, footerY + 8, {
          lineBreak: false,
        });
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(palette.textMuted)
        .text(`Page ${i + 1} of ${totalPages}`, contentLeft, footerY + 8, {
          width: contentWidth,
          align: 'right',
          lineBreak: false,
        });
      doc.page.margins.bottom = savedBottomMargin;
    }

    doc.end();
  } catch (error) {
    console.error('PDF Error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).send('Unable to generate PDF');
  }
};

export const downloadSalesExcel = async (req: Request, res: Response): Promise<void> => {
  try {
    const { filter, start, end } = req.query as SalesReportQuery;
    const { fromDate, toDate } = getDateRangeFromFilter(filter, start, end);

    const salesData = await adminRepository.getSalesTableRows(fromDate, toDate, true, false);

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Sales Report');

    sheet.columns = [
      { header: 'Order ID', key: 'orderId', width: 18 },
      { header: 'Customer', key: 'username', width: 25 },
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Product', key: 'product', width: 30 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Quantity', key: 'quantity', width: 10 },
      { header: 'Amount (₹)', key: 'amount', width: 15 },
      { header: 'Discount (₹)', key: 'discount', width: 15 },
    ];

    salesData.forEach((row) => {
      sheet.addRow({
        orderId: row.orderId,
        username: row.username,
        date: new Date(row.date).toDateString(),
        product: row.product,
        status: row.status,
        quantity: row.quantity,
        amount: row.amount,
        discount: row.discount ?? 0,
      });
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename=sales-report.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Excel Error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).send('Unable to generate Excel');
  }
};
