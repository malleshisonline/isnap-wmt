import { LEAD_SOURCES, LEAD_STATUSES } from "../../leads/schemas/leadSchema";
import { SELLER_STATUSES } from "../schemas/sellerSchema";

const date = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : null;
const money = (value) =>
  value == null || value === "" ? "-" : `₹${(Number(value) / 100).toLocaleString("en-IN")}`;

function Item({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm text-ink">{children || "-"}</dd>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-8">
      <h3 className="mb-4 border-b border-line pb-2 text-base font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

const grid = "grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3";

export default function SellerDetails({ seller, isAdmin, onClose }) {
  const p = seller.sellerProfile ?? {};
  const status = SELLER_STATUSES.find((s) => s.value === seller.accountStatus);
  const lead = p.lead;
  const leadStatus = LEAD_STATUSES.find((s) => s.value === lead?.status);
  const leadSource = LEAD_SOURCES.find((s) => s.value === lead?.source);
  const services = p.services ?? [];

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center gap-4">
        {p.businessLogoUrl ? (
          <img src={p.businessLogoUrl} alt={`${p.businessName} logo`} className="size-20 rounded-md border border-line bg-white object-contain" />
        ) : (
          <div aria-hidden="true" className="grid size-20 place-items-center rounded-md bg-field text-2xl font-semibold text-muted">
            {(p.businessName ?? "?").charAt(0).toUpperCase()}
          </div>
        )}
        <div>
          <h2 className="text-xl font-semibold text-ink">{p.businessName}</h2>
          <p className="text-sm text-muted">{p.sellerName}</p>
          <span className={`mt-2 inline-block rounded px-3 py-1 text-xs ${status?.className ?? ""}`}>
            {status?.label ?? seller.accountStatus}
          </span>
        </div>
      </div>

      <Section title="Business Information">
        <dl className={grid}>
          <Item label="Business Name">{p.businessName}</Item>
          <Item label="Seller Name">{p.sellerName}</Item>
          <Item label="Mobile Number">{p.mobileNumber}</Item>
          <Item label="SPOC Name">{p.spocName}</Item>
          <Item label="SPOC Mobile Number">{p.spocMobileNumber}</Item>
          <Item label="Email Id">{seller.email}</Item>
          <Item label="State">{p.state}</Item>
          <Item label="City">{p.city}</Item>
          <Item label="GST Number">{p.gstNumber}</Item>
          {isAdmin && <Item label="Combined monthly sales">{money(p.combinedMonthlySales)}</Item>}
          <Item label="Referred By">{p.referredBy}</Item>
          <div className="sm:col-span-2"><Item label="Address">{p.address}</Item></div>
        </dl>
      </Section>

      <Section title="Account">
        <dl className={grid}>
          <Item label="Email Verified">{seller.emailVerifiedAt ? date(seller.emailVerifiedAt) : "Not yet"}</Item>
          <Item label="Created On">{date(seller.createdAt)}</Item>
          <Item label="Contract">{p.isContracted ? `Contracted${p.contractedAt ? ` on ${date(p.contractedAt)}` : ""}` : "Not contracted"}</Item>
        </dl>
      </Section>

      {lead && (
        <Section title="Converted From Lead">
          <dl className={grid}>
            <Item label="Customer Name">{lead.customerName}</Item>
            <Item label="Mobile Number">{lead.phone}</Item>
            <Item label="Email Id">{lead.email}</Item>
            <Item label="Business Name">{lead.businessName}</Item>
            <Item label="Business Type">{lead.businessType}</Item>
            <Item label="Lead Source">{leadSource?.label ?? lead.source}</Item>
            <Item label="Lead Status">{leadStatus?.label ?? lead.status}</Item>
            <Item label="Follow Up">{date(lead.followUpAt)}</Item>
            <Item label="Converted On">{date(lead.convertedAt)}</Item>
            <div className="sm:col-span-2 xl:col-span-3"><Item label="Lead Details">{lead.details}</Item></div>
          </dl>
        </Section>
      )}

      <Section title={`Services (${services.length})`}>
        {services.length === 0 ? (
          <p className="text-sm text-muted">No services added.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-line">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-thead">
                <tr>
                  {["Service", "Cost", "Duration", "No. of Days", "Team"].map((h) => (
                    <th key={h} scope="col" className="px-4 py-3 text-left font-semibold text-ink">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {services.map((row) => (
                  <tr key={row.id ?? row.serviceId} className="border-t border-line text-muted">
                    <td className="px-4 py-3 text-ink">{row.service?.name ?? "-"}</td>
                    <td className="px-4 py-3">{row.quotePending ? "Quote pending" : money(row.cost)}</td>
                    <td className="px-4 py-3">{row.duration}</td>
                    <td className="px-4 py-3">{row.noOfDays}</td>
                    <td className="px-4 py-3">{row.service?.team?.name ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <div className="mt-auto flex justify-end pt-10">
        <button onClick={onClose} className="h-12 min-w-28 cursor-pointer rounded-md border border-line bg-field px-6 text-sm text-ink">
          Close
        </button>
      </div>
    </div>
  );
}