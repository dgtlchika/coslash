import { Fingerprint, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { archetypeAxisColors as axisColors } from '@/pages/coslash/lib/archetype';
import './archetype-loading.css';

const dimensions = [
  { pair: 'E / I', poles: 'Ensemble / Immersed', signals: 4 },
  { pair: 'S / N', poles: 'Shipper / Navigator', signals: 3 },
  { pair: 'T / F', poles: 'Test-led / Feel-led', signals: 3 },
  { pair: 'J / P', poles: 'Judge / Patron', signals: 5 },
];
function Skeleton({ className }: { className: string }) {
  return <div className={cn('bg-coslash-line rounded', className)} />;
}
function RunningCoslash() {
  return (
    <svg viewBox="0 0 60 64" className="size-8" fill="none" aria-hidden="true">
      <g className="archetype-runner-body">
        <path
          d="M42 7c5 1 7 5 4 10L27 51c-3 5-9 6-12 2-2-3 0-6 2-10l20-33c1-2 3-3 5-3Z"
          fill="currentColor"
        />
        <path
          className="archetype-runner-leg-a"
          d="m20 51-3 7"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          className="archetype-runner-leg-b"
          d="m25 52 2 6"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="38" cy="24" r="6.3" fill="var(--coslash-surface)" />
        <circle cx="39.7" cy="24.8" r="2.3" fill="currentColor" />
      </g>
    </svg>
  );
}

export function ArchetypeLoading({ error, onRetry }: { error?: string; onRetry?: () => void }) {
  return (
    <div className="@container" aria-busy={!error}>
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 pb-4" aria-hidden="true">
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-8 w-36" />
      </div>
      <div
        className="grid items-start gap-5 @4xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]"
        data-archetype-layout
        data-archetype-loading
      >
        <div
          className="border-coslash-line bg-coslash-surface min-w-0 rounded-xl border p-4 sm:p-5"
          data-archetype-replay
        >
          <h2 className="text-sm font-semibold">Your median session</h2>
          {error ? (
            <div role="alert" className="space-y-3 py-3 text-sm">
              <p>{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="bg-coslash-soft focus-visible:ring-coslash-accent flex cursor-pointer items-center gap-2 rounded-lg p-2 text-xs focus-visible:ring-2"
              >
                <RotateCcw className="size-3" />
                Retry
              </button>
            </div>
          ) : (
            <p role="status" className="text-coslash-muted py-3 text-xs">
              Finding the patterns in your sessions…
            </p>
          )}
          <div aria-hidden="true" className="space-y-6">
            <div className="border-coslash-line flex gap-5 border-y py-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex-1 space-y-2">
                  <Skeleton className="h-2 w-3/4" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              ))}
            </div>
            {[0, 1, 2].map((round) => (
              <div key={round} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3">
                <div className="border-coslash-line flex flex-col items-end gap-2 border-r-2 pt-2 pr-2">
                  <Skeleton className="h-2 w-6" />
                  <Skeleton className="h-2 w-3" />
                </div>
                <div className="flex min-w-0 flex-col gap-4">
                  <div className="border-info bg-info-bg w-4/5 space-y-2 self-end rounded-lg border p-3">
                    <Skeleton className="h-2 w-1/3" />
                    <Skeleton className="h-1.5 w-full" />
                    <Skeleton className="h-1.5 w-2/3" />
                  </div>
                  <div className="border-success space-y-3 border-l-2 py-1 pl-3">
                    <Skeleton className="h-2 w-3/4" />
                    <div className="flex gap-1">
                      {Array.from({ length: 12 }, (_, i) => (
                        <Skeleton key={i} className="size-2" />
                      ))}
                    </div>
                  </div>
                  <div className="border-coslash-line w-[94%] space-y-2 rounded-lg border p-3">
                    <Skeleton className="h-2 w-1/3" />
                    {[0, 1, 2, 3].map((i) => (
                      <Skeleton
                        key={i}
                        className={cn('h-1.5', { 'w-full': i % 2 === 0, 'w-3/4': i % 2 !== 0 })}
                      />
                    ))}
                  </div>
                  <Skeleton className="h-2 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div
          className="border-coslash-line bg-coslash-surface min-w-0 rounded-xl border p-5"
          data-archetype-type
        >
          <p className="text-coslash-muted flex items-center gap-2 text-[10px] font-semibold tracking-widest uppercase">
            <Fingerprint className="text-info-fg size-4" />
            Your AMBTI · Agent management style
          </p>
          <div aria-hidden="true">
            <div className="grid grid-cols-4 gap-2 pt-3">
              {axisColors.map((color, i) => (
                <div
                  key={i}
                  className={cn('flex flex-col items-center gap-3 rounded-lg px-2 py-4', color.surface)}
                >
                  <Skeleton className="h-7 w-5" />
                  <Skeleton className="h-2 w-4/5" />
                  <Skeleton className="h-2 w-1/2" />
                </div>
              ))}
            </div>
            <div className="space-y-3 pt-5">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
            <div className="space-y-5 pt-5">
              {dimensions.map((dimension, i) => (
                <div key={dimension.pair} data-loading-axis={dimension.pair}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className={cn('font-semibold', axisColors[i].text)}>{dimension.pair}</span>
                    <span className="text-coslash-muted text-[11px]">{dimension.poles}</span>
                  </div>
                  <div className="relative my-2 h-8 overflow-hidden">
                    <div
                      className={cn('absolute inset-x-0 top-6 h-1.5 rounded-full', axisColors[i].surface)}
                    />
                    <div
                      className={cn('archetype-runner absolute inset-x-0 top-0 h-8', axisColors[i].text, {
                        'archetype-runner-paused': !!error,
                      })}
                      style={{ animationDelay: `-${i * 0.65}s` }}
                    >
                      <RunningCoslash />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    {Array.from({ length: dimension.signals }, (_, j) => (
                      <div
                        key={j}
                        className="grid h-8 grid-cols-[3rem_minmax(0,1fr)] items-start gap-3"
                        data-loading-signal
                      >
                        <Skeleton className="mt-1 h-1.5 w-full" />
                        <div className="space-y-2">
                          <Skeleton className={cn('h-2.5', { 'w-4/5': j % 2 === 0, 'w-2/3': j % 2 !== 0 })} />
                          <Skeleton className="h-2 w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
