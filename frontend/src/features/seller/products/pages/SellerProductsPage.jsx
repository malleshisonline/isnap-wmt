import { Clock, FileSpreadsheet, Images, Info } from "lucide-react";
import StatCard from "../../../../components/ui/StatCard";
import { errorMessage } from "../../../../lib/errorMessage";
import { usePermissions } from "../../../auth/hooks/usePermissions";
import OwnSubmissions from "../components/OwnSubmissions";
import ProductFileForm from "../components/ProductFileForm";
import ProductLinkForm from "../components/ProductLinkForm";
import { useProducts } from "../hooks/useProducts";
import Loading from "../../../../components/ui/Loading";

const day = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default function SellerProductsPage() {
  const { can } = usePermissions();
  const { data, isPending, error, refetch } = useProducts();
  const items = data?.items ?? [];
  const count = (type) => String(items.filter((item) => item.type === type).length);
  const canSend = data?.canSubmit && can("catalog.create");

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-ink">Products</h1>
        <p className="mt-1 text-sm text-muted">Send us your product details and images. Our catalogue team uses them to list your products.</p>
      </header>
      {isPending && <Loading label="Loading your products..." />}
      {!data && error && (
        <div role="alert" className="p-4">
          <p className="text-red-600">{errorMessage(error, "Couldn't load your products.")}</p>
          <button type="button" onClick={() => refetch()} className="mt-3 h-11 cursor-pointer rounded-md border border-line px-5 text-ink">Try again</button>
        </div>
      )}
      {data && !data.canSubmit && (
        <p className="flex items-start gap-2 rounded-xl border border-line bg-surface p-6 text-sm text-muted">
          <Info size={18} aria-hidden="true" className="mt-px shrink-0" />
          Product listing is not part of your services. Contact your account manager to add Catalogue Live.
        </p>
      )}
      {data && (data.canSubmit || items.length > 0) && (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <StatCard icon={FileSpreadsheet} label="Product files sent" value={count("FILE")} />
            <StatCard icon={Images} label="Image links sent" value={count("DRIVE_LINK")} />
            <StatCard icon={Clock} label="Last sent" value={items.length ? day(items[0].createdAt) : "Not yet"} />
          </div>
          {canSend && (
            <div className="grid gap-4 lg:grid-cols-2">
              <ProductFileForm />
              <ProductLinkForm />
            </div>
          )}
          <OwnSubmissions items={items} canRemove={can("catalog.create")} />
        </>
      )}
    </div>
  );
}
