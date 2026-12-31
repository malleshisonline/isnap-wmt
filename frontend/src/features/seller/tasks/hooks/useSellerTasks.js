import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getServices, getServiceTasks } from "../api/sellerTasksApi";

const KEY = "seller-tasks";

export const useServices = (options) => useQuery({ queryKey: [KEY], queryFn: getServices, ...options });

export const useServiceTasks = (serviceId, params) =>
  useQuery({ queryKey: [KEY, serviceId, params], queryFn: () => getServiceTasks(serviceId, params), placeholderData: keepPreviousData });
