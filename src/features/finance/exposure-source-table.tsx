import { IconChevronDown } from '@tabler/icons-react';
import type { FunctionReturnType } from 'convex/server';

import type { api } from '../../../convex/_generated/api';
import { decimal } from '../../../convex/lib/portfolioMath';
import { exposureMoney, exposurePercent } from './exposure-format';
import { nzDate } from './finance-ui';

type Breakdown = FunctionReturnType<typeof api.portfolio.getExposure>['breakdowns'][number];

export function ExposureSourceTable({ group, currency }: { group: Breakdown; currency: string }) {
  const dimension = group.dimension === 'assetClass' ? 'asset class' : group.dimension;
  const sources = [...group.sources].sort((left, right) => {
    const gap = decimal(right.remainingUnmappedValue) - decimal(left.remainingUnmappedValue);
    return gap < 0n ? -1 : gap > 0n ? 1 : left.name.localeCompare(right.name);
  });
  return (
    <section aria-label="Unmapped exposure" className="mt-6 border-t pt-5">
      <h3 className="font-heading text-xl">Unmapped exposure by holding</h3>
      <p className="mt-1 mb-3 max-w-2xl text-sm text-muted-foreground">
        {exposureMoney(group.remainingUnmappedValue, currency)} remains unattributed to a named {dimension} allocation.
        A disclosure can be incomplete even when the unmapped amount is zero. Gross weights and offsets can exceed 100%.
      </p>
      {sources.length ? (
        <div className="overflow-hidden rounded-xl border">
          {sources.map((source) => (
            <details key={source.positionId} className="group border-b last:border-b-0">
              <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 p-3 hover:bg-muted/55 group-open:bg-muted/55 sm:px-4 [&::-webkit-details-marker]:hidden">
                <div className="min-w-0">
                  <p className="font-medium wrap-anywhere">{source.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {source.status === 'complete'
                      ? 'Complete disclosure'
                      : source.status === 'partial'
                        ? 'Partial disclosure'
                        : 'Missing disclosure'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{exposureMoney(source.remainingUnmappedValue, currency)}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Unmapped</p>
                </div>
                <IconChevronDown className="size-4 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="space-y-3 border-t bg-muted/25 p-3 text-sm sm:px-4">
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-xs text-muted-foreground">Disclosed amount</dt>
                    <dd className="mt-1 font-medium">{exposureMoney(source.reportedValue, currency)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Assumed amount</dt>
                    <dd className="mt-1 font-medium">{exposureMoney(source.assumedValue, currency)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Disclosed weight</dt>
                    <dd className="mt-1 font-medium">{exposurePercent(String(Number(source.reportedWeight) * 100))}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Disclosure date</dt>
                    <dd className="mt-1 font-medium">
                      {source.allocationDate ? nzDate(source.allocationDate) : 'No dated disclosure'}
                    </dd>
                  </div>
                </dl>
                <p className="text-xs text-muted-foreground">
                  {source.status === 'complete'
                    ? 'The disclosure is complete for this source date.'
                    : source.status === 'missing'
                      ? `Add a dated actual ${dimension} allocation.`
                      : source.grossExposure || source.hasSignedOffsets
                        ? `Add the remaining ${dimension} holdings and net offsets.`
                        : `Add the remaining ${dimension} holdings, cash and offsets.`}
                </p>
                {source.source && (
                  <details className="rounded-lg border bg-card p-3 text-xs">
                    <summary className="cursor-pointer font-medium">Source evidence</summary>
                    <p className="mt-2 wrap-anywhere">{source.source}</p>
                    <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{source.evidence}</p>
                  </details>
                )}
                {source.assumptionSource && (
                  <details className="rounded-lg border bg-[#fff7e7] p-3 text-xs text-[#773a21]">
                    <summary className="cursor-pointer font-medium">
                      Country assumption{source.assumptionDate ? ' dated ' + nzDate(source.assumptionDate) : ''}
                    </summary>
                    <p className="mt-2 wrap-anywhere">{source.assumptionSource}</p>
                    <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{source.assumptionEvidence}</p>
                  </details>
                )}
              </div>
            </details>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No disclosure sources in this view.</p>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        Unmapped amounts are positive gaps after disclosed allocations and enabled assumptions. Assumptions cannot
        establish verified coverage. These amounts exclude positions with unresolved valuations.
      </p>
    </section>
  );
}
