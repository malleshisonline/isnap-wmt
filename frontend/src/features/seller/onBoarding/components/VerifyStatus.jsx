import Loading from "../../../../components/ui/Loading";

export default function VerifyStatus({ status, onRetry }) {
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      {status === "checking" && (
        <Loading label="Checking your link..." />
      )}
      {status === "invalid" && (
        <div role="alert">
          <h1 className="text-xl font-semibold text-ink">This link doesn't work</h1>
          <p className="mt-2 text-muted">
            It may be incomplete or expired. Ask your sales manager to send a new one.
          </p>
        </div>
      )}
      {status === "failed" && (
        <div role="alert">
          <p className="text-ink">We couldn't check your link.</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 cursor-pointer rounded-md bg-[#2fb81b] px-6 py-3 text-white"
          >
            Try again
          </button>
        </div>
      )}
    </main>
  );
}
