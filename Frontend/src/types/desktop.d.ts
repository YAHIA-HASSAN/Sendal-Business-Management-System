export {};

declare global {
  interface Window {
    sendalDesktop?: {
      apiBase: string;
      printInvoice: (contentHeight: number) => Promise<void>;
    };
  }
}
