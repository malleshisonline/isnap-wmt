import { Link } from "react-router-dom";

export default function PageHeader({
  title,
  actionLabel,
  actionTo,
  actionOnClick,
  actionIcon: Icon,
  secondaryActionLabel,
  secondaryActionTo,
  secondaryActionIcon: SecondaryIcon,
  tertiaryActionLabel,
  tertiaryActionOnClick,
  tertiaryActionIcon: TertiaryIcon,
  tertiaryActionDisabled = false,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-white p-5">
      <h1 className="text-xl font-semibold text-gray-800">{title}</h1>
      <div className="flex flex-wrap gap-2">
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
        {secondaryActionTo && (
          <Link
            to={secondaryActionTo}
            className="inline-flex items-center gap-2 rounded-md border border-[#3fa535] px-5 py-3 text-sm text-[#268b1a] hover:bg-green-50"
          >
            {SecondaryIcon && <SecondaryIcon size={18} />}
            {secondaryActionLabel}
          </Link>
        )}
        {tertiaryActionOnClick && (
          <button
            type="button"
            onClick={tertiaryActionOnClick}
            disabled={tertiaryActionDisabled}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#3fa535] px-5 py-3 text-sm text-[#268b1a] hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {TertiaryIcon && <TertiaryIcon size={18} />}
            {tertiaryActionLabel}
          </button>
        )}
      </div>
    </div>
  );
}