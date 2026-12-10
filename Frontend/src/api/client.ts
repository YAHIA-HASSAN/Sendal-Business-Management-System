// Compatibility barrel for existing page imports; domain operations live in services/.
export { login, approveDiscount } from "../services/authService";
export {
  getInventoryProducts,
  getProducts,
  getCategories,
  createCategory,
  createProduct,
  updateProduct,
} from "../services/inventoryService";
export {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from "../services/customerService";
export {
  getUsers,
  createUser,
  updateUser,
  deleteUser,
} from "../services/userService";
export {
  getCashDrawer,
  getCashMovements,
  createExpense,
} from "../services/cashService";
export {
  getInvoices,
  getBillDetails,
  issueInvoice,
  recordBillPayment,
} from "../services/billingService";
export { getDashboardData } from "../services/dashboardService";
export type {
  ApiUser,
  ProductInput,
  UserInput,
  CashMovement,
} from "./contracts";
