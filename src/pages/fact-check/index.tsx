import React from 'react';
import { NewInvestigation } from './NewInvestigation';

export function FactCheckSection(): React.ReactElement {
  return (
    <section className="mb-8 space-y-6">
      <div className="rounded-2xl border border-[#e4e6de] bg-white p-6 md:p-8 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <h3 className="text-xl font-semibold">Fact Check & Verify</h3>
        <p className="mt-2 text-sm text-[#718078]">
          Use this workspace to investigate specific claims, verify sources, and gather evidence.
        </p>
        <div className="mt-6">
          <NewInvestigation />
        </div>
      </div>
    </section>
  );
}
