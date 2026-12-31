import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addTask, assignTasks, getAssignees, getTask, getTasks, runTaskAction } from "../api/tasksApi";

const KEY = "tasks";

export const useTasks = (params) =>
  useQuery({ queryKey: [KEY, "list", params], queryFn: () => getTasks(params), placeholderData: keepPreviousData });

export const useTask = (id) => useQuery({ queryKey: [KEY, "detail", id], queryFn: () => getTask(id), retry: false });

export const useAssignees = (departmentId) =>
  useQuery({ queryKey: [KEY, "assignees", departmentId], queryFn: () => getAssignees(departmentId) });

// Refresh also after an error: someone else may have changed the task a moment earlier.
// Purchased services show the same tasks and their progress.
const useTaskMutation = (mutationFn) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [KEY] });
      queryClient.invalidateQueries({ queryKey: ["purchased-services"] });
    },
  });
};

export const useAssignTasks = () => useTaskMutation(assignTasks);
export const useTaskAction = () => useTaskMutation(runTaskAction);
export const useAddTask = () => useTaskMutation(addTask);
