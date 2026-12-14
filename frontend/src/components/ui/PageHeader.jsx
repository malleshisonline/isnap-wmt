import { Link } from "react-router-dom";

export default function PageHeader({ title, actionLabel, actionTo, actionOnClick, actionIcon: Icon }) {
  return (
    <div className="flex items-center justify-between rounded-md bg-white p-5">
      <h1 className="text-xl font-semibold text-gray-800">{title}</h1>
      {(actionTo || actionOnClick) && (
        actionTo ? (
        <Link
          to={actionTo}
          className="inline-flex items-center gap-2 rounded-md bg-[#3fa535] px-5 py-3 text-sm text-white hover:bg-[#368f2d]"
        >
          {Icon && <Icon size={18} />}
          {actionLabel}
        </Link>
        ) : (
          <button
            type="button"
            onClick={actionOnClick}
            className="inline-flex items-center gap-2 rounded-md bg-[#3fa535] px-5 py-3 text-sm text-white hover:bg-[#368f2d]"
          >
            {Icon && <Icon size={18} />}
            {actionLabel}
          </button>
        )
      )}
    </div>
  );
}