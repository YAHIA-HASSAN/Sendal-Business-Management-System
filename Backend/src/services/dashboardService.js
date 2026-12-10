export function createDashboardService(repository) {
  return { getSummary: () => repository.summary() };
}
