import { ChevronDown } from 'lucide-react';
import type { FaqItem } from '@/lib/seo/site';

interface FaqListProps {
  faqs: FaqItem[];
  heading?: string;
  headingId?: string;
}

export function FaqList({ faqs, heading = 'Questions people ask', headingId = 'faq-heading' }: FaqListProps) {
  return (
    <section aria-labelledby={headingId} className="scroll-mt-24">
      <h2
        id={headingId}
        className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]"
      >
        {heading}
      </h2>
      <div className="mt-7 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
        {faqs.map((faq) => (
          <details key={faq.q} className="group py-1">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left font-display text-[length:var(--font-size-base)] font-bold text-[var(--color-text)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-primary)] lg:text-[length:var(--font-size-lg)] [&::-webkit-details-marker]:hidden">
              {faq.q}
              <ChevronDown
                className="h-5 w-5 shrink-0 text-[var(--color-primary)] transition-transform duration-[var(--duration-normal)] group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="max-w-3xl pb-5 text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
              {faq.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
