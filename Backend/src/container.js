import { billingRepository } from "./repositories/billingRepository.js";
import { cashRepository } from "./repositories/cashRepository.js";
import { dashboardRepository } from "./repositories/dashboardRepository.js";
import { inventoryRepository } from "./repositories/inventoryRepository.js";
import { resourceRepository } from "./repositories/resourceRepository.js";
import { userRepository } from "./repositories/userRepository.js";
import { createAuthService } from "./services/authService.js";
import { createBillingService } from "./services/billingService.js";
import { createCashService } from "./services/cashService.js";
import { createDashboardService } from "./services/dashboardService.js";
import { createInventoryService } from "./services/inventoryService.js";
import { createResourceService } from "./services/resourceService.js";

export const authService = createAuthService(userRepository);
export const billingService = createBillingService(billingRepository);
export const cashService = createCashService(cashRepository);
export const dashboardService = createDashboardService(dashboardRepository);
export const inventoryService = createInventoryService(inventoryRepository);
export const resourceService = createResourceService(resourceRepository);
