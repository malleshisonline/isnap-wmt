import { Camera, Trash2 } from "lucide-react";
import Avatar from "../../../components/ui/Avatar";
import { ROLE_LABELS } from "../../../config/roleLabels";
import { toast } from "../../../lib/toast";
import { useRemovePhoto, useUploadPhoto } from "../hooks/useAccount";
import { plainButton } from "./styles";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_MB = 2;

export default function ProfileHeader({ profile }) {
  const upload = useUploadPhoto();
  const remove = useRemovePhoto();
  const busy = upload.isPending || remove.isPending;
  const isSeller = profile.role === "SELLER";
  const noun = isSeller ? "logo" : "photo";

  const pick = (event) => {
    const [file] = event.target.files;
    event.target.value = ""; // lets the same file be chosen again
    if (!file) return;
    if (!TYPES.includes(file.type)) return toast.error("Choose a JPG, PNG or WEBP image.");
    if (file.size > MAX_MB * 1024 * 1024) return toast.error(`The image must be ${MAX_MB} MB or smaller.`);
    upload.mutate(file);
  };

  return (
    <section className="flex flex-col items-center gap-5 rounded-2xl border border-line bg-surface p-5 text-center shadow-sm sm:flex-row sm:p-6 sm:text-left">
      <Avatar src={profile.photoUrl} name={profile.name} size={88} logo={isSeller} />
      <div className="min-w-0 flex-1">
        <h1 className="break-words text-2xl font-bold text-ink">{profile.name}</h1>
        <p className="mt-1 break-all text-sm text-muted">{profile.email}</p>
        <span className="mt-2 inline-block rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">{ROLE_LABELS[profile.role]}</span>
      </div>
      {profile.canChangePhoto && (
        <div className="flex flex-col items-center gap-2 sm:items-end">
          <div className="flex flex-wrap justify-center gap-2">
            <label className={`${plainButton} focus-within:outline-2 focus-within:outline-[#3fa535] ${busy ? "pointer-events-none opacity-60" : ""}`}>
              <Camera size={18} aria-hidden="true" /> {profile.photoUrl ? `Change ${noun}` : `Add ${noun}`}
              <input type="file" accept={TYPES.join(",")} disabled={busy} onChange={pick} className="sr-only" />
            </label>
            {profile.photoUrl && (
              <button type="button" disabled={busy} onClick={() => remove.mutate()} className={plainButton}>
                <Trash2 size={18} aria-hidden="true" /> Remove
              </button>
            )}
          </div>
          <p className="text-xs text-muted">JPG, PNG or WEBP, up to {MAX_MB} MB</p>
        </div>
      )}
    </section>
  );
}
