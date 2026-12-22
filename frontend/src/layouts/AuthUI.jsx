import { Link } from "react-router-dom";

export function AuthCard({ title, children }) {
  return (
    <main
      className="flex min-h-dvh items-center justify-center overflow-hidden  bg-green-900 px-4 sm:py-6  py-4"
      style={{
        backgroundImage:
          "linear-gradient(to bottom, rgb(150 210 90 / 0.65), rgb(45 70 30 / 0.85)), url(/login-bg.jpg)",
      }}
    >
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-lime-400/70 via-green-700/65 to-green-950/85">
        <div
        className="absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
          backgroundSize: "267px 267px",
        }}
      />
      <section className="relative z-10 w-full max-w-[520px] rounded-2xl bg-white px-6 py-6 shadow-2xl sm:px-9 sm:py-8">
          <div className="w-full max-w-[471px]  mx-auto ">
            <img
              src="/images/isnap logo.png"
              alt="isnap"
              className="mx-auto h-14 object-contain"
            />
            <h1 className="mt-6 mb-8 text-center text-2xl font-semibold text-[#3fa535] dark:text-green-400">
              {title}
            </h1>
            {children}
            <p className="mt-6 text-center">
              <Link
                to="/login"
                className="text-sm text-gray-700 hover:underline"
              >
                Back to Login
              </Link>
            </p>
          </div>
          </section>
        </div>
    </main>
  );
}

export function Field({ id, label, icon: Icon, error, trailing, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm text-gray-700">
        {label}
        <span className="text-red-600">*</span>
      </label>
      <div className="flex h-14 items-center gap-2 rounded-md bg-[#f5f7fb] px-5 text-slate-500 focus-within:ring-2 focus-within:ring-[#3fa535]">
        <Icon size={18} aria-hidden="true" />
        <input
          id={id}
          aria-invalid={Boolean(error)}
          className="h-full w-full bg-transparent text-sm text-gray-900 outline-none"
          {...props}
        />
        {trailing}
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error.message}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ pending, children }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="mx-auto block h-14 w-full max-w-[214px] cursor-pointer rounded-full bg-gradient-to-b from-[#29c012] to-[#3fa535] text-sm font-medium text-white disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "PLEASE WAIT..." : children}
    </button>
  );
}
