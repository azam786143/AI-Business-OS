export interface Invoice {
  id: string;
  customer: string;
  amount: number;
  date: string;
  item: string;
  qty: number;
}

export interface WhatsAppMessage {
  id: string;
  sender: "bot" | "user" | "customer";
  text: string;
  timestamp: string;
  status?: "sent" | "delivered" | "read";
}

export interface BusinessState {
  inventory: {
    shirts: number;
    jeans: number;
  };
  profit: number;
  pendingInvoicesAmount: number;
  invoices: Invoice[];
  whatsappMessages: WhatsAppMessage[];
  logs: Array<{
    id: string;
    timestamp: string;
    type: "info" | "success" | "warning";
    message: string;
  }>;
}

export interface ParsedTransaction {
  action: "stock_in" | "sale" | "query";
  item: string;
  qty: number;
  inventory_change: number;
  invoice: { customer: string; amount: number } | null;
  whatsapp_message: string | null;
  profit_change: number;
  alert: string | null;
}

export interface SurvivalAnalysis {
  daysLeft: number;
  orderRecommendation: string;
  expectedProfit: string;
}
