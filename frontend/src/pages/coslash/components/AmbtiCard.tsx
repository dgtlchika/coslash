import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Fingerprint, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  archetypeMarkdown,
  archetypeAxisColors as axisColors,
  percent,
  signalValue,
  type ArchetypeGroup,
} from '@/pages/coslash/lib/archetype';

export function AmbtiCard({ group, label = 'All agents' }: { group: ArchetypeGroup; label?: string }) {
  const type = group.ambti;
  const markdown = archetypeMarkdown(group, label);
  const [copy, setCopy] = useState<{ text: string; status: 'copying' | 'copied' | 'error' } | null>(null);
  const attempt = useRef(0);
  const status = copy?.text === markdown ? copy.status : null;
  useEffect(
    () => () => {
      attempt.current++;
    },
    [],
  );
  useEffect(() => {
    if (copy?.status !== 'copied') return;
    const timer = window.setTimeout(() => setCopy(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copy]);
  const copyResults = async () => {
    const current = ++attempt.current;
    setCopy({ text: markdown, status: 'copying' });
    try {
      await navigator.clipboard.writeText(markdown);
      if (attempt.current === current) setCopy({ text: markdown, status: 'copied' });
    } catch {
      if (attempt.current === current) setCopy({ text: markdown, status: 'error' });
    }
  };
  return (
    <div className="border-coslash-line bg-coslash-surface min-w-0 rounded-xl border p-5" data-archetype-type>
      <div className="flex items-start justify-between gap-3">
        <p className="text-coslash-muted flex min-w-0 items-center gap-2 text-[10px] font-semibold tracking-widest uppercase">
          <Fingerprint className="text-info-fg size-4 shrink-0" />
          Your AMBTI · Agent management style
        </p>
        <button
          type="button"
          onClick={() => void copyResults()}
          disabled={status === 'copying'}
          aria-label="Copy AMBTI results as Markdown"
          title={status === 'copied' ? 'Copied' : 'Copy results as Markdown'}
          className="text-coslash-muted hover:bg-coslash-soft focus-visible:ring-coslash-accent grid size-7 shrink-0 cursor-pointer place-items-center rounded-md focus-visible:ring-2 disabled:opacity-50"
        >
          {status === 'copied' ? <Check className="text-success-fg size-4" /> : <Copy className="size-4" />}
        </button>
      </div>
      {status === 'copied' && (
        <p role="status" className="sr-only">
          Copied to clipboard
        </p>
      )}
      {status === 'error' && (
        <p role="alert" className="text-danger-fg pt-1 text-[11px]">
          Could not copy. Allow clipboard access and try again.
        </p>
      )}
      <div className="grid grid-cols-4 gap-2 pt-3" aria-label={`Type ${type.code}`}>
        {type.axes.map((axis, i) => (
          <div
            key={axis.pair}
            data-ambti-letter={axis.letter}
            className={cn(
              'min-w-0 rounded-lg px-1 py-3 text-center',
              axisColors[i].surface,
              axisColors[i].text,
            )}
          >
            <span className="block font-mono text-3xl font-semibold">{axis.letter}</span>
            <span className="block truncate pt-1 text-[10px] font-medium">
              {axis.letter === axis.pair[0] ? axis.first : axis.letter === '?' ? 'Unrecorded' : axis.second}
            </span>
            <span className="block pt-1 font-mono text-[11px]">{percent(axis.strength)}</span>
          </div>
        ))}
      </div>
      <h2 className="pt-4 text-xl font-semibold tracking-tight">
        <span>{type.name}</span>
      </h2>
      <p className="text-coslash-muted pt-1 text-sm leading-relaxed">{type.description}</p>
      <div className="space-y-5 pt-5">
        {type.axes.map((axis, i) => {
          const colors = axisColors[i];
          return (
            <div key={axis.pair}>
              <div className="flex flex-wrap items-baseline justify-between gap-1 text-xs">
                <span className={cn('font-semibold', colors.text)}>
                  {axis.pair[0]}/{axis.pair[1]} · {axis.letter} {percent(axis.strength)}
                </span>
                <span className="text-coslash-muted text-[11px]">
                  {axis.first} / {axis.second}
                </span>
              </div>
              <div className={cn('relative my-2 h-2 rounded-full', colors.surface)}>
                <span className="bg-coslash-muted absolute -top-1 left-1/2 h-4 w-px" />
                {axis.score != null && (
                  <span
                    className={cn(
                      'border-coslash-surface absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2',
                      colors.fill,
                    )}
                    style={{ left: `${Math.max(2, Math.min(98, (1 - axis.score) * 100))}%` }}
                  />
                )}
              </div>
              {axis.borderline && (
                <p className="text-warning-fg pb-2 text-[11px]">Borderline · within 3 points of 50%</p>
              )}
              <div className="space-y-2.5">
                {axis.signals.map((signal) => {
                  const width = signal.pull == null ? 0 : Math.abs(signal.pull - 0.5) * 100;
                  const left = signal.pull != null && signal.pull >= 0.5 ? 50 - width : 50;
                  return (
                    <div
                      key={signal.key}
                      className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-3 text-xs"
                    >
                      <div
                        className="bg-coslash-soft relative mt-1.5 h-1.5 rounded-full"
                        title={
                          signal.pull == null
                            ? signal.reason
                            : `${percent(signal.pull)} toward ${axis.pair[0]}`
                        }
                      >
                        <span
                          className={cn('absolute inset-y-0 rounded-full', colors.fill)}
                          style={{ left: `${left}%`, width: `${width}%` }}
                        />
                        <span className="bg-coslash-muted absolute -top-0.5 left-1/2 h-2.5 w-px" />
                      </div>
                      <div className={cn('min-w-0', { 'text-coslash-muted': signal.reason != null })}>
                        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                          <span className={cn('font-mono font-semibold', { [colors.text]: !signal.reason })}>
                            {signal.reason ? 'n/a' : signalValue(signal.key, signal.value)}
                          </span>
                          <span>{signal.label}</span>
                          {signal.weight === 2 && (
                            <Star
                              className="text-coslash-muted size-3 shrink-0"
                              aria-label="Defining signal, double weight"
                            />
                          )}
                        </div>
                        <p className="text-coslash-muted pt-0.5 text-[10px]">
                          {signal.reason
                            ? `n/a · ${signal.reason}`
                            : `Leans ${signal.pull != null && signal.pull >= 0.5 ? axis.pair[0] : axis.pair[1]} · ${percent(signal.pull)} toward ${axis.pair[0]}${signal.weight === 2 ? ' · double weight' : ''}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="border-coslash-line text-coslash-muted mt-5 border-t pt-3 text-[11px] leading-relaxed">
        Usage patterns, not personality. Neutral points are judgment calls; unavailable signals are left out.
      </p>
    </div>
  );
}
