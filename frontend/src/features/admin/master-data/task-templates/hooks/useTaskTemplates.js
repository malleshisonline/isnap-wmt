import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteTask, deleteTemplate, getTaskTemplate, getTaskTemplates, saveTask, updateTaskStatus } from "../api/taskTemplatesApi";

const KEY = "task-templates";

export const useTaskTemplates = () => useQuery({ queryKey: [KEY], queryFn: getTaskTemplates });

export const useTaskTemplate = (serviceId) =>
  useQuery({ queryKey: [KEY, serviceId], queryFn: () => getTaskTemplate(serviceId) });

const useTemplateMutation = (mutationFn) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  });
};

export const useSaveTask = () => useTemplateMutation(saveTask);
export const useTaskStatus = () => useTemplateMutation(updateTaskStatus);
export const useDeleteTask = () => useTemplateMutation(deleteTask);
export const useDeleteTemplate = () => useTemplateMutation(deleteTemplate);
