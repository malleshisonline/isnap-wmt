import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/context/AuthContext";
import { useBasePath } from "../../auth/hooks/useBasePath";
import * as api from "../api/notificationsApi";

const EVERY_MS = 30 * 1000;

// The user id is in the key, so the next person to log in never sees the previous one's list
const useKey = () => ["notifications", useAuth().user?.id];

// Asks again every 30 seconds, also in a background tab, so the sound can call the user back
export const useLatestNotifications = () =>
  useQuery({
    queryKey: [...useKey(), "latest"],
    queryFn: api.getLatest,
    refetchInterval: EVERY_MS,
    refetchIntervalInBackground: true,
    retry: false,
  });

export const useNotificationsPage = (params) =>
  useQuery({ queryKey: [...useKey(), "list", params], queryFn: () => api.getNotifications(params), placeholderData: keepPreviousData });

function useNotificationMutation(mutationFn) {
  const queryClient = useQueryClient();
  const queryKey = useKey();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey }) });
}

export const useMarkAllRead = () => useNotificationMutation(api.markAllRead);

// Marks it as read and opens the page it is about
export function useOpenNotification() {
  const navigate = useNavigate();
  const base = useBasePath();
  const read = useNotificationMutation(api.markRead);
  return (item) => {
    if (!item.readAt) read.mutate(item.id);
    if (item.path) navigate(`${base}/${item.path}`);
  };
}
