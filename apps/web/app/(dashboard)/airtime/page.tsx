import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Buy Airtime' };

export default function AirtimePage() {
  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-24 lg:pb-6 lg:px-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Airtime</h1>
      {/* TODO: AirtimePurchaseForm */}
    </div>
  );
}
