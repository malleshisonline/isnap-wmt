import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "../../../lib/toast";
import { useAuth } from "../../auth/context/AuthContext";
import * as api from "../api/accountApi";

const useKey = () => ["account-profile", useAuth().user?.id];

export const useProfile = () => useQuery({ queryKey: useKey(), queryFn: api.getProfile });

// Every answer is the updated profile. The top bar reads the logged-in user, so that is updated too.
function useProfileMutation(mutationFn, message) {
  const queryClient = useQueryClient();
  const queryKey = useKey();
  const { updateUser } = useAuth();
  return useMutation({
    mutationFn,
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKey, profile);
      updateUser({
        name: profile.name,
        [profile.role === "SELLER" ? "brandLogoUrl" : "profilePhotoUrl"]: profile.photoUrl,
      });
      toast.success(message);
    },
  });
}

export const useUpdateProfile = () => useProfileMutation(api.updateProfile, "Profile saved.");
export const useUploadPhoto = () => useProfileMutation(api.uploadPhoto, "Photo updated.");
export const useRemovePhoto = () => useProfileMutation(api.removePhoto, "Photo removed.");

export const useChangePassword = () =>
  useMutation({
    mutationFn: api.changePassword,
    onSuccess: () => toast.success("Password changed. Your other devices are logged out."),
  });
