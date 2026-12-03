import bcrypt from 'bcrypt';
import ExcelJS from 'exceljs';
import type { Request, Response } from 'express';
import PDFDocument from 'pdfkit';
import { ERROR_MESSAGES } from '../../../shared/constants/errorMessages.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { getDateRangeFromFilter } from '../../../shared/utils/salesReport.js';
import { adminRepository } from './admin.repository.js';
import type {
  AdminLoginBody,
  DashboardQuery,
  SalesReportQuery,
} from './admin.types.js';

export const pageError = async (_req: Request, res: Response): Promise<void> => {
  res.render('admin-error');
};

export const getLogin = async (req: Request, res: Response): Promise<void> => {
  if (req.session.admin) {
    res.redirect('/admin');
    return;
  }
  res.render('admin-login', { message: null });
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
      res.status(HttpStatus.UNAUTHORIZED).render('admin-login', {
        message: ERROR_MESSAGES.AUTH.ADMIN_NOT_FOUND,
      });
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
    res.status(HttpStatus.NOT_FOUND).redirect('/pageerror');
  }
};

export const getDashboard = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.session.admin) {
      res.redirect('/admin/login');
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

    res.render('dashboard', {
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
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/pageerror');
  }
};

export const postLogout = (req: Request, res: Response): void => {
  try {
    req.session.destroy((err: unknown) => {
      if (err) {
        console.error('Admin logout destroy error:', err);
        res.redirect('/pageerror');
        return;
      }
      res.clearCookie('admin.sid');
      res.redirect('/admin/login');
    });
  } catch (error) {
    console.log('Admin Logout error', error);
    res.redirect('/pageerror');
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
    const cancelledCount = salesData.filter((s) => s.status === 'cancelled').length;
    const returnedCount = salesData.filter((s) => s.status === 'returned').length;
    const totalDiscount = salesData.reduce((sum, s) => sum + (s.discount || 0), 0);

    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=sales-report.pdf');

    doc.pipe(res);

    doc.fontSize(18).text('ReadNest Sales Report', { align: 'center' });
    doc
      .fontSize(10)
      .text(`Period: ${fromDate.toDateString()} - ${toDate.toDateString()}`, {
        align: 'center',
      });
    doc.fontSize(10).text(`Generated on: ${new Date().toDateString()}`, {
      align: 'center',
    });

    doc.moveDown(1.5);

    doc.font('Helvetica-Bold').fontSize(12).text('Sales Summary');
    doc.moveDown(0.5);
    doc.font('Helvetica').fontSize(10);

    doc.text(`Total Orders        : ${uniqueOrders}`);
    doc.text(`Total Sales         : ₹${totalSales.toFixed(2)}`);
    doc.text(`Total Discount      : ₹${totalDiscount.toFixed(2)} `);
    doc.text(`Cancelled Products  : ${cancelledCount}`);
    doc.text(`Returned Products   : ${returnedCount}`);
    doc.text(`Refund Amount       : -₹${refundAmount.toFixed(2)}`);

    doc.moveDown(2.5);

    const col = {
      no: 40,
      user: 70,
      product: 180,
      qty: 340,
      date: 380,
      amount: 460,
    };
    const rowHeight = 22;
    let y = doc.y;

    const drawRow = (
      rowY: number,
      no: string,
      user: string,
      product: string,
      qty: string,
      date: string,
      amount: string,
    ): void => {
      doc
        .fontSize(10)
        .text(no, col.no, rowY, { width: 25 })
        .text(user, col.user, rowY, { width: 100 })
        .text(product, col.product, rowY, { width: 140 })
        .text(qty, col.qty, rowY, { width: 30, align: 'center' })
        .text(date, col.date, rowY, { width: 80 })
        .text(amount, col.amount, rowY, { width: 80, align: 'right' });
    };

    const drawLine = (lineY: number): void => {
      doc
        .strokeColor('#aaa')
        .lineWidth(0.5)
        .moveTo(40, lineY)
        .lineTo(555, lineY)
        .stroke();
    };

    doc.font('Helvetica-Bold');
    drawRow(y, 'No', 'Customer', 'Product', 'Qty', 'Date', 'Amount');
    drawLine(y + rowHeight);
    y += rowHeight;
    doc.font('Helvetica');

    if (!salesData.length) {
      doc.moveDown(2).fontSize(12).text('No sales found for selected period.');
    } else {
      salesData.forEach((item, index) => {
        if (y > doc.page.height - 50) {
          doc.addPage();
          y = 50;
          doc.font('Helvetica-Bold');
          drawRow(y, 'No', 'Customer', 'Product', 'Qty', 'Date', 'Amount');
          drawLine(y + rowHeight);
          y += rowHeight;
          doc.font('Helvetica');
        }

        drawRow(
          y,
          String(index + 1),
          item.username,
          item.product,
          String(item.quantity),
          new Date(item.date).toDateString(),
          `₹${item.amount.toFixed(2)}`,
        );

        drawLine(y + rowHeight);
        y += rowHeight;
      });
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
