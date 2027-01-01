export {};

declare global {
  interface Window {
    sendalDesktop?: {
      apiBase: string;
      printInvoice: (receipt: {
        number: number;
        date: string;
        customerName?: string;
        customerPhone?: string;
        items: Array<{ name: string; quantity: number; price: number }>;
        payments: Array<{ amount: number }>;
        amount: number;
        discount: number;
        notes?: string;
      }) => Promise<void>;
    };
  }
}
