export interface AdminLoginBody {
  email: string;
  password: string;
}

export interface DashboardQuery {
  filter?: string;
  start?: string;
  end?: string;
  page?: string;
}

export interface SalesReportQuery {
  filter?: string;
  start?: string;
  end?: string;
}

export interface SalesTableRow {
  orderId: string;
  username: string;
  date: Date;
  product: string;
  quantity: number;
  status: string;
  amount: number;
  discount?: number;
}
