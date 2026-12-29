import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
  FormField,
  Input,
  Select,
} from "../../../../../components/ui/FormField";
import { errorMessage } from "../../../../../lib/errorMessage";
import { useDepartmentsQuery } from "../../departments/hooks/useDepartments";
import {
  DESIGNATIONS,
  employeeEditSchema,
  employeeSchema,
  GENDERS,
  PROFILE_MAX,
  PROOF_MAX,
  PROOF_TYPES,
} from "../schemas/employeesSchema";
import FilePicker from "../../../../../components/ui/FilePicker";
import { uploadFile } from "../api/uploadApi";
import { toEmployeePayload } from "../schemas/employeesSchema";
import { usePermissions } from "../../../../auth/hooks/usePermissions";
import { toast, toastFormErrors } from "../../../../../lib/toast";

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
    formState: { errors },
  } = useForm({
    resolver: zodResolver(isEdit ? employeeEditSchema : employeeSchema),
    defaultValues,
  });
  const departments = useDepartmentsQuery({ page: 1, limit: 100, search: "" });
  // ID proofs are Admin-only, and only Admin can make someone a Manager (the API enforces both).
  const { isAdmin } = usePermissions();
  const designations = isAdmin ? DESIGNATIONS : DESIGNATIONS.filter((d) => d.value === "Employee");
  const [photo, setPhoto] = useState(null);
  const [proof, setProof] = useState(null);
  const [stage, setStage] = useState("");
  const [formError, setFormError] = useState("");
  const submissionLock = useRef(false);
  const busy = Boolean(stage) || isSubmitting;
  const submitText =
    stage === "uploading"
      ? "Uploading files..."
      : busy
        ? isEdit
          ? "Saving..."
          : "Creating..."
        : submitLabel;
  const fileLabels = [
    photo && "profile photo",
    proof && "address proof",
  ].filter(Boolean);

  const handleFormSubmit = async (values) => {
    if (submissionLock.current || isSubmitting) return;

    if (proof && !values.addressProofType) {
      setFormError("Select the address proof type.");
      toast.error("Not saved. Select the address proof type.");
      return;
    }

    submissionLock.current = true;
    setFormError("");
    const uploads = [
      ...(photo
        ? [{ key: "photo", label: "Profile photo", run: () => uploadFile(photo, "profile-photo") }]
        : []),
      ...(proof
        ? [{ key: "proof", label: "Address proof", run: () => uploadFile(proof, "address-proof") }]
        : []),
    ];

    try {
      const uploadedFiles = {};
      if (uploads.length) {
        setStage("uploading");
        const results = await Promise.allSettled(uploads.map((upload) => upload.run()));
        const failures = results.flatMap((result, index) =>
          result.status === "rejected"
            ? [`${uploads[index].label} upload failed: ${errorMessage(result.reason, result.reason?.message ?? "Please try again.")}`]
            : [],
        );
        if (failures.length) {
          toast.error(failures.join(" "));
          // userMessage: errorMessage() shows this text as it is
          throw Object.assign(new Error("Upload failed"), { userMessage: failures.join(" ") });
        }

        uploads.forEach((upload, index) => {
          uploadedFiles[upload.key] = results[index].value;
        });
      }

      setStage("creating");
      const payload = toEmployeePayload(values, {
        photo: uploadedFiles.photo
          ? {
            url: uploadedFiles.photo.data.url,
            publicId: uploadedFiles.photo.data.publicId,
          }
          : null,
        proof: uploadedFiles.proof
          ? {
            publicId: uploadedFiles.proof.data.publicId,
            format: uploadedFiles.proof.data.format,
            resourceType: uploadedFiles.proof.data.resourceType,
          }
          : null,
        isCreate: !isEdit,
      });
      await onSubmit(payload);
    } catch (error) {
      setFormError(errorMessage(error, error?.message ?? "Employee could not be saved. Check your details and try again."));
    } finally {
      submissionLock.current = false;
      setStage("");
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit(handleFormSubmit, toastFormErrors)}
      className="flex min-h-full flex-col"
    >
      <fieldset disabled={busy} className="grid min-w-0 gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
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
              <option key={g.value} value={g.value}>{g.label}</option>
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
              {designations.map((d) => (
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
        {isAdmin && (
          <FormField id="addressProofType" label="Address Proof Type">
            <Select id="addressProofType" {...register("addressProofType")}>
              <option value="">Select proof type</option>
              {PROOF_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </Select>
          </FormField>
        )}
        <div className="hidden xl:block" />

        <FilePicker
          id="profilePhoto"
          label="Profile Photo"
          accept="image/*"
          maxMb={PROFILE_MAX}
          file={photo}
          onChange={setPhoto}
          currentUrl={employee?.profilePhotoUrl}
        />
        {isAdmin && (
          <FilePicker
            id="addressProof"
            label="Address Proof"
            accept="image/*,application/pdf"
            maxMb={PROOF_MAX}
            file={proof}
            onChange={setProof}
            currentUrl={employee?.hasAddressProof ? employee.addressProofUrl : null}
          />
        )}
      </fieldset>

      {busy && (
        <div role="status" aria-live="polite" className="mt-6 flex items-start gap-3 rounded-lg border border-green-100 bg-green-50 p-4 text-sm text-green-800">
          <span aria-hidden="true" className="mt-0.5 size-4 shrink-0 animate-spin rounded-full border-2 border-green-700 border-r-transparent" />
          <span>
            <span className="block font-medium">
              {stage === "uploading"
                ? `Uploading ${fileLabels.join(" and ")} to secure storage...`
                : isEdit
                  ? "Saving employee..."
                  : "Creating employee..."}
            </span>
            {stage === "uploading" && (
              <span className="mt-1 block text-xs text-green-700">
                Employee creation will start once the selected files are uploaded.
              </span>
            )}
          </span>
        </div>
      )}
      {formError && (
        <p role="alert" className="mt-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {formError}
        </p>
      )}
      {serverError && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {serverError}
        </p>
      )}

      <div className="mt-auto flex justify-end gap-3 pt-10">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy}
          className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60"
        >
          {submitText}
        </button>
      </div>
    </form>
  );
}
