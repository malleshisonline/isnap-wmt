import { errorMessage } from "../../../../lib/errorMessage";

// Shows the loading and error state of a dashboard card, and the content once there is data
export default function CardState({ query, name, children }) {
  if (query.isPending) {
    return <div role="status" aria-label={`Loading ${name}`} className="h-32 animate-pulse rounded-xl bg-field" />;
  }
  if (!query.data) {
    return (
      <div role="alert" className="text-sm">
        <p className="text-red-600">{errorMessage(query.error, `Couldn't load ${name}.`)}</p>
        <button type="button" onClick={() => query.refetch()} className="mt-3 h-11 cursor-pointer rounded-md border border-line px-5 text-ink">Try again</button>
      </div>
    );
  }
  return children;
}
