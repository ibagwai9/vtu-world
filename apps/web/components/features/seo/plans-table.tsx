import {
  CATEGORY_LABELS,
  formatNaira,
  getNetwork,
  type CatalogBundle,
} from '@/lib/seo/catalog';

interface PlansTableProps {
  bundles: CatalogBundle[];
  showNetwork?: boolean;
  caption?: string;
  id?: string;
}

export function PlansTable({ bundles, showNetwork = false, caption, id }: PlansTableProps) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <table id={id} className="w-full min-w-[560px] border-collapse text-left">
        {caption ? (
          <caption className="border-b border-[var(--color-border)] px-5 py-3 text-left text-[length:var(--font-size-sm)] font-medium text-[var(--color-muted)]">
            {caption}
          </caption>
        ) : null}
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-2)] text-[length:var(--font-size-xs)] uppercase tracking-[var(--letter-spacing-wide)] text-[var(--color-muted)]">
            {showNetwork ? <th scope="col" className="px-5 py-3 font-semibold">Network</th> : null}
            <th scope="col" className="px-5 py-3 font-semibold">Plan</th>
            <th scope="col" className="px-5 py-3 font-semibold">Data</th>
            <th scope="col" className="px-5 py-3 font-semibold">Validity</th>
            <th scope="col" className="px-5 py-3 font-semibold">Type</th>
            <th scope="col" className="px-5 py-3 text-right font-semibold">Price</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)] text-[length:var(--font-size-sm)]">
          {bundles.map((bundle, index) => (
            <tr key={`${bundle.network}-${bundle.name}-${bundle.priceKobo}-${index}`} className="align-top">
              {showNetwork ? (
                <td className="whitespace-nowrap px-5 py-3 font-semibold text-[var(--color-primary)]">
                  {getNetwork(bundle.network)?.name ?? bundle.network}
                </td>
              ) : null}
              <td className="px-5 py-3 font-medium text-[var(--color-text)]">{bundle.name}</td>
              <td className="whitespace-nowrap px-5 py-3 text-[var(--color-text-sub)]">
                {bundle.dataSize ?? '—'}
              </td>
              <td className="whitespace-nowrap px-5 py-3 text-[var(--color-text-sub)]">
                {bundle.validity ?? '—'}
              </td>
              <td className="whitespace-nowrap px-5 py-3 text-[var(--color-muted)]">
                {CATEGORY_LABELS[bundle.category]}
              </td>
              <td className="whitespace-nowrap px-5 py-3 text-right font-display font-bold text-[var(--color-text)]">
                {formatNaira(bundle.priceKobo)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
