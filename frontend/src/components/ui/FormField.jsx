const control =
  "w-full rounded-md border border-gray-200 bg-[#f5f7fb] px-4 text-sm text-gray-900 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-[#3fa535] disabled:opacity-70";

export const Input = (props) => <input className={`${control} h-12`} {...props} />;
export const Select = (props) => <select className={`${control} h-12`} {...props} />;
export const Textarea = (props) => <textarea className={`${control} min-h-28 py-3`} {...props} />;

export function FormField({ id, label, required, error, className = "", children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm text-gray-800">
        {label}
        {required && <span className="text-red-600">*</span>}
      </label>
      {children}
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error.message}
        </p>
      )}
    </div>
  );
}