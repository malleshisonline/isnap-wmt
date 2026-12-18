import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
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
} from "../schemas/employeesSchema";
import FilePicker from "../../../../../components/ui/FilePicker";
import { uploadFile } from "../api/uploadApi";
import { toEmployeePayload } from "../schemas/employeesSchema";
import { promise } from "zod";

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
  const [photo, setPhoto] = useState(null);
  const [proof, setProof] = useState(null);

  //function to upload photos to cloudinary

  const handleFormSubmit = async (values) => {
    try {
      const [uploadPhoto, uploadProof] = await Promise.all([
        photo ? uploadFile(photo, "profile") : Promise.resolve(null),

        proof ? uploadFile(proof, "address-proof") : Promise.resolve(null),
      ]);
      const payload = toEmployeePayload(values, {
        photo: uploadPhoto
          ? {
              url: uploadPhoto.data.url,
              id: uploadPhoto.data.publicId,
            }
          : null,
        proof: uploadProof
          ? { url: uploadProof.data.url, id: uploadProof.data.publicId }
          : null,
        employee,
        isCreate: !isEdit,
      });
      await onSubmit(payload);
    } catch (error) {
      console.error("File upload: ", error);
    }
  };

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
        <FormField id="addressProofType" label="Address Proof Type">
          <Select id="addressProofType" {...register("addressProofType")}>
            <option value="">Select proof type</option>
            {PROOF_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </FormField>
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
        <FilePicker
          id="addressProof"
          label="Address Proof"
          accept="image/*,application/pdf"
          maxMb={PROOF_MAX}
          file={proof}
          onChange={setProof}
          currentUrl={employee?.addressProofUrl}
        />
      </div>

      {serverError && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {serverError}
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
          disabled={isSubmitting}
          className="h-12 min-w-28 cursor-pointer rounded-md bg-[#2fb81b] px-6 text-sm text-white disabled:cursor-wait disabled:opacity-60"
        >
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
