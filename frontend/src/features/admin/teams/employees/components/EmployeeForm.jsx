import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
  FormField,
  Input,
  Select,
} from "../../../../../components/ui/FormField";
import { useDepartmentsQuery } from "../../departments/hooks/useDepartments";
import {
  DESIGNATIONS,
  employeeEditSchema,
  employeeSchema,
  GENDERS,
  PROFILE_MAX,
  PROOF_MAX,
  PROOF_TYPES,
  toEmployeePayload,
} from "../schemas/employeesSchema";
import FilePicker from "../../../../../components/ui/FilePicker";
import { uploadFile } from "../api/uploadApi";

export default function EmployeeForm({
  mode = "create",
  defaultValues,
  employee, // edit only
  isSubmitting,
  submitLabel,
  serverError,
  onSubmit,
  onCancel,
}) {
  const isEdit = mode === "edit";

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(isEdit ? employeeEditSchema : employeeSchema),
    defaultValues,
  });

  const departments = useDepartmentsQuery({ page: 1, limit: 100, search: "" });

  // Newly chosen files (not uploaded yet)
  const [photo, setPhoto] = useState(null);
  const [proof, setProof] = useState(null);

  // Edit mode: "remove the file that is already saved"
  const [removePhoto, setRemovePhoto] = useState(false);
  const [removeProof, setRemoveProof] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Remembers finished uploads, so retrying a failed save does not upload the same file twice
  const uploaded = useRef({ photo: null, proof: null });

  const uploadOnce = async (slot, file, type) => {
    if (!file) return null;
    const cached = uploaded.current[slot];
    if (cached && cached.file === file) return cached.data;

    const res = await uploadFile(file, type);
    uploaded.current[slot] = { file, data: res.data };
    return res.data;
  };

  /* ---------- file picker handlers ---------- */

  // Choosing a new file cancels a pending "remove"
  const handlePhotoChange = (file) => {
    setPhoto(file ?? null);
    if (file) setRemovePhoto(false);
  };

  const handleProofChange = (file) => {
    setProof(file ?? null);
    if (file) setRemoveProof(false);
  };

  /* ---------- submit ---------- */

  const handleFormSubmit = async (values) => {
    setSubmitError("");

    // A new proof file needs its type (Aadhaar or PAN)
    if (proof && !values.addressProofType) {
      setError("addressProofType", { message: "Select the proof type." });
      return;
    }

    // 1. Upload the files first
    let photoData = null;
    let proofData = null;

    setUploading(true);
    try {
      [photoData, proofData] = await Promise.all([
        uploadOnce("photo", photo, "profile-photo"),
        uploadOnce("proof", proof, "address-proof"),
      ]);
    } catch (error) {
      setSubmitError(error.response?.data?.message ?? "File upload failed.");
      return;
    } finally {
      setUploading(false);
    }

    // 2. Save the employee
    try {
      const payload = toEmployeePayload(values, {
        photo: photoData,
        proof: proofData,
        removePhoto,
        removeProof,
        isCreate: !isEdit,
      });
      await onSubmit(payload);
    } catch (error) {
      const details = error.response?.data?.errors
        ?.map((e) => e.message)
        .join(", ");
      setSubmitError(
        details ||
        error.response?.data?.message ||
        "Could not save the employee.",
      );
    }
  };

  /* ---------- what to show for files that are already saved ---------- */

  const hasSavedPhoto = isEdit && Boolean(employee?.profilePhotoUrl);
  const hasSavedProof = isEdit && Boolean(employee?.hasAddressProof);

  const message = submitError || serverError;
  const busy = isSubmitting || uploading;

  return (
    <form
      noValidate
      onSubmit={handleSubmit(handleFormSubmit)}
      className="flex min-h-full flex-col"
    >
      <div className="grid min-w-0 gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
        <FormField
          id="fullName"
          label="Employee Name"
          required
          error={errors.fullName}
        >
          <Input
            id="fullName"
            placeholder="Employee Name"
            {...register("fullName")}
          />
        </FormField>
        <FormField
          id="employeeId"
          label="Employee ID"
          required
          error={errors.employeeId}
        >
          <Input
            id="employeeId"
            placeholder="EMP-001"
            {...register("employeeId")}
          />
        </FormField>
        <FormField id="gender" label="Gender" required error={errors.gender}>
          <Select id="gender" {...register("gender")}>
            <option value="">Select gender</option>
            {GENDERS.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </Select>
        </FormField>

        <FormField id="email" label="Email Id" required error={errors.email}>
          {isEdit ? (
            <Input id="email" value={employee.email} readOnly disabled />
          ) : (
            <Input
              id="email"
              type="email"
              placeholder="Email Id"
              {...register("email")}
            />
          )}
        </FormField>
        <FormField
          id="mobileNumber"
          label="Mobile Number"
          required
          error={errors.mobileNumber}
        >
          <Input
            id="mobileNumber"
            inputMode="numeric"
            maxLength={10}
            placeholder="Mobile Number"
            {...register("mobileNumber")}
          />
        </FormField>
        <FormField
          id="designation"
          label="Designation"
          required
          error={errors.designation}
        >
          {isEdit ? (
            <Input
              id="designation"
              value={employee.designation}
              readOnly
              disabled
            />
          ) : (
            <Select id="designation" {...register("designation")}>
              <option value="">Select designation</option>
              {DESIGNATIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </Select>
          )}
        </FormField>

        <FormField
          id="departmentId"
          label="Department"
          required
          error={errors.departmentId}
        >
          <Select
            id="departmentId"
            disabled={departments.isPending}
            {...register("departmentId")}
          >
            <option value="">
              {departments.isPending
                ? "Loading departments..."
                : "Select department"}
            </option>
            {departments.data?.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          {departments.isError && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              Couldn't load departments.
            </p>
          )}
        </FormField>
        <FormField
          id="addressProofType"
          label="Address Proof Type"
          error={errors.addressProofType}
        >
          <Select id="addressProofType" {...register("addressProofType")}>
            <option value="">Select proof type</option>
            {PROOF_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </FormField>
        <div className="hidden xl:block" />

        {/* Profile photo */}
        <div>
          <FilePicker
            id="profilePhoto"
            label="Profile Photo"
            accept="image/*"
            maxMb={PROFILE_MAX}
            file={photo}
            onChange={handlePhotoChange}
            currentUrl={removePhoto ? null : employee?.profilePhotoUrl}
          />
          {removePhoto ? (
            <p className="mt-1 text-xs text-muted">
              The current photo will be removed when you save.{" "}
              <button
                type="button"
                onClick={() => setRemovePhoto(false)}
                className="cursor-pointer underline"
              >
                Undo
              </button>
            </p>
          ) : (
            hasSavedPhoto &&
            !photo && (
              <button
                type="button"
                onClick={() => setRemovePhoto(true)}
                className="mt-1 cursor-pointer text-xs text-red-600 underline"
              >
                Remove current photo
              </button>
            )
          )}
        </div>

        {/* Address proof */}
        <div>
          <FilePicker
            id="addressProof"
            label="Address Proof"
            accept="image/*,application/pdf"
            maxMb={PROOF_MAX}
            file={proof}
            onChange={handleProofChange}
            currentUrl={
              hasSavedProof && !removeProof ? employee.addressProofUrl : null
            }
          />
          {removeProof ? (
            <p className="mt-1 text-xs text-muted">
              The current document will be removed when you save.{" "}
              <button
                type="button"
                onClick={() => setRemoveProof(false)}
                className="cursor-pointer underline"
              >
                Undo
              </button>
            </p>
          ) : (
            hasSavedProof &&
            !proof && (
              <button
                type="button"
                onClick={() => setRemoveProof(true)}
                className="mt-1 cursor-pointer text-xs text-red-600 underline"
              >
                Remove current document
              </button>
            )
          )}
        </div>
      </div>

      {message && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {message}
        </p>
      )}

      <div className="mt-auto flex justify-end gap-3 pt-10">
        <button
          type="button"
          onClick={onCancel}
          className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy}
          className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60"
        >
          {uploading
            ? "Uploading files..."
            : isSubmitting
              ? "Saving..."
              : submitLabel}
        </button>
      </div>
    </form>
  );
}