// @vitest-environment jsdom
import { act } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AmbtiButton } from '@/pages/coslash/components/AmbtiButton';
import { AmbtiCard } from '@/pages/coslash/components/AmbtiCard';
import { ArchetypeReplay } from '@/pages/coslash/components/ArchetypeReplay';
import { ArchetypeResults, ArchetypeView } from '@/pages/coslash/components/ArchetypeView';
import { CoslashHeader } from '@/pages/coslash/components/session-list/CoslashHeader';
import {
  archetypeMarkdown,
  draw,
  MAX_REPLAY_MS,
  replay,
  replaySchedule,
  seeded,
  type ArchetypeResponse,
} from '@/pages/coslash/lib/archetype';

const fixtures = import.meta.glob<ArchetypeResponse>(
  '../../../../../collector/internal/archetype/testdata/profiles/*.json',
  { eager: true, import: 'default' },
);
const profile = (name: string) =>
  Object.entries(fixtures).find(([path]) => path.endsWith(`/${name}.json`))![1];
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each(Object.entries(fixtures))('renders shared simulation %s', (_path, data) => {
  const { container } = render(<ArchetypeResults data={data} seed={123} />);
  const group = data.groups.all;
  const model = replay(group, 123);
  if (group.sessions > 0) {
    expect(screen.getByLabelText(`Type ${group.ambti.code}`)).toBeTruthy();
    expect(screen.getByText(group.ambti.name)).toBeTruthy();
    expect(screen.getByText(group.ambti.description)).toBeTruthy();
    expect(container.querySelectorAll('[data-round]').length).toBe(group.rounds.length);
    expect(container.querySelectorAll('[data-lane]').length).toBe(model.lanes >= 2 ? model.lanes : 0);
    expect(container.querySelectorAll('[data-repo]').length).toBe(model.repos);
    expect(container.querySelectorAll('[data-decision]').length).toBe(model.decisions);
    expect(
      [...container.querySelectorAll('[data-action]')].map((el) => el.getAttribute('data-action')).sort(),
    ).toEqual(model.actions.map((a) => a.key).sort());
    for (const action of model.actions)
      expect(
        container.querySelector(`[data-action="${action.key}"]`)?.classList.contains('border-dashed'),
      ).toBe(action.placement === 'random');
    for (const axis of group.ambti.axes) {
      if (axis.borderline) expect(container.textContent).toContain('Borderline');
      for (const signal of axis.signals)
        if (signal.reason) expect(container.textContent).toContain(`n/a · ${signal.reason}`);
    }
  }
  expect(container.textContent).not.toMatch(/NaN|undefined|null|Infinity/);
  expect(container.textContent).not.toContain('Unstable results');
  expect(container.textContent).not.toContain('Partial data');
  expect(container.querySelector('[role=alert]')).toBeNull();
});
it('uses deterministic draws and action thresholds', () => {
  const group = profile('type-ESTJ').groups.all;
  expect(replay(group, 8)).toEqual(replay(group, 8));
  expect(replay(group, 8)).not.toEqual(replay(group, 9));
  expect(draw([1, 2, 3, 4, 5], () => 0)).toBe(1);
  expect(draw([1, 2, 3, 4, 5], () => 0.5)).toBe(3);
  expect(draw(null, seeded(1))).toBeNull();
  for (const key of [
    'withEdits',
    'editedTested',
    'browser',
    'closed',
    'withPR',
    'withSkill',
    'withAsk',
    'withSub',
    'compacted',
  ]) {
    expect(replay(profile(`share-${key}-49`).groups.all, 1).actions.some((a) => a.key === key)).toBe(false);
    expect(replay(profile(`share-${key}-51`).groups.all, 1).actions.some((a) => a.key === key)).toBe(true);
  }
});
it('keeps the header neutral and makes no archetype request', () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const onClick = vi.fn();
  render(
    <TooltipProvider>
      <CoslashHeader
        machines={[]}
        diagnostics={null}
        onSettings={() => {}}
        theme="light"
        onThemeChange={() => {}}
        themeDisabled={false}
        onRetry={() => {}}
        retrying={false}
        leading={<AmbtiButton pressed={false} onClick={onClick} parsedSessions={5} />}
      />
    </TooltipProvider>,
  );
  const button = screen.getByRole('button', { name: 'Open your AMBTI session archetype' });
  expect(button.textContent).toBe('AMBTI');
  expect(button.getAttribute('aria-pressed')).toBe('false');
  expect(button.className).toContain('focus-visible:ring-2');
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
});
it('retries a failed page request and ignores an obsolete window response', async () => {
  let oldResolve!: (response: Response) => void;
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new Error('Temporarily unavailable'))
    .mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          oldResolve = resolve;
        }),
    )
    .mockResolvedValue({ ok: true, json: async () => profile('type-ESTJ') });
  vi.stubGlobal('fetch', fetch);
  const onBack = vi.fn();
  render(<ArchetypeView onBack={onBack} />);
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  fireEvent.change(screen.getByRole('combobox', { name: 'Archetype window' }), { target: { value: '30' } });
  await screen.findByLabelText('Type ESTJ');
  await act(async () => oldResolve({ ok: true, json: async () => profile('type-INTJ') } as Response));
  expect(screen.queryByLabelText('Type INTJ')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Back to sessions' }));
  expect(onBack).toHaveBeenCalledOnce();
});

it('opens a transient archetype view and returns to the previous session view', async () => {
  const { CoslashLayout } = await import('@/pages/coslash/components/CoslashLayout');
  const { buildReviewIndex } = await import('@/pages/coslash/lib/review');
  const { DEFAULT_SESSION_VIEW_PREFERENCES, saveSessionViewPreferences, loadSessionViewPreferences } =
    await import('@/pages/coslash/lib/session-view-preferences');
  saveSessionViewPreferences({ ...DEFAULT_SESSION_VIEW_PREFERENCES, view: 'insights' });
  const fetch = vi.fn().mockImplementation(async (path: string) => ({
    ok: true,
    json: async () =>
      path.includes('/search/status') ? { state: 'ready', indexed: 5 } : profile('type-ESTJ'),
  }));
  vi.stubGlobal('fetch', fetch);
  const changed = vi.fn();
  const props = {
    sessions: [],
    reviewIndex: buildReviewIndex([]),
    latestHandoffs: new Map(),
    onOpenHandoffTarget: () => {},
    machines: [],
    banner: <div role="alert">Session data needs attention</div>,
    range: 'all' as const,
    onRangeChange: () => {},
    onViewChange: changed,
    selectedSessionKey: null,
    onSelectSession: () => {},
    diagnostics: null,
    onSettings: () => {},
    theme: 'light' as const,
    onThemeChange: () => {},
    themeDisabled: false,
    onRetry: () => {},
    onRetrySessions: () => {},
    retrying: false,
    isLoading: false,
    loadError: null,
    synthesisCostVersion: null,
    reviewerOptions: [],
    remoteReviewerOptions: [],
    canRetryRemoteReviewers: false,
    onRetryRemoteReviewers: () => {},
    onReviewStarted: () => {},
  };
  const view = render(<CoslashLayout {...props} />);
  const button = screen.getByRole('button', { name: 'Open your AMBTI session archetype' });
  expect(fetch.mock.calls.filter(([path]) => String(path).includes('/archetype'))).toHaveLength(0);
  await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(button);
  await screen.findByLabelText('Type ESTJ');
  expect(screen.queryByText('Session data needs attention')).toBeNull();
  expect(button.getAttribute('aria-pressed')).toBe('true');
  expect(changed).toHaveBeenLastCalledWith('archetype');
  expect(loadSessionViewPreferences().view).toBe('insights');
  fireEvent.click(screen.getByRole('button', { name: 'Back to sessions' }));
  expect(changed).toHaveBeenLastCalledWith('insights');
  expect(screen.getByText('Session data needs attention')).toBeTruthy();
  expect(button.getAttribute('aria-pressed')).toBe('false');
  view.unmount();
  render(<CoslashLayout {...props} />);
  expect(screen.queryByRole('heading', { name: 'Session Archetype' })).toBeNull();
  sessionStorage.clear();
});

it('reveals prompt, work and reply in sequence and can show all immediately', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  vi.spyOn(performance, 'now').mockImplementation(() => Date.now());
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  try {
    const data = profile('replay-rounds-1');
    const schedule = replaySchedule(replay(data.groups.all, 1));
    const timing = schedule.rounds[0];
    const view = render(<ArchetypeResults data={data} seed={1} />);
    const { container } = view;
    const round = container.querySelector<HTMLElement>('[data-round="1"]')!;
    expect(round.hidden).toBe(true);
    await act(async () => vi.advanceTimersByTime(schedule.steps[timing.prompt].at));
    expect(round.hidden).toBe(false);
    expect(screen.getByText('Agent at work').closest('[hidden]')).toBeTruthy();
    await act(async () =>
      vi.advanceTimersByTime(schedule.steps[timing.work].at - schedule.steps[timing.prompt].at),
    );
    expect(screen.getByText('Agent at work').closest('[hidden]')).toBeNull();
    expect(screen.getByText(/Agent reply/).closest('[hidden]')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
    expect(screen.getByText(/Agent reply/).closest('[hidden]')).toBeNull();
    const changed = profile('replay-rounds-6');
    view.rerender(<ArchetypeResults data={changed} seed={1} />);
    expect(container.querySelector<HTMLElement>('[data-round="1"]')!.hidden).toBe(true);
    const next = replaySchedule(replay(changed.groups.all, 1));
    await act(async () => vi.advanceTimersByTime(next.steps[next.rounds[0].prompt].at));
    expect(container.querySelector<HTMLElement>('[data-round="1"]')!.hidden).toBe(false);
    expect(container.querySelector<HTMLElement>('[data-round="6"]')!.hidden).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

it('keeps the summary compact and updates the letter tiles when changing agents', () => {
  const data = structuredClone(profile('coverage-codex-only'));
  data.groups.codex = profile('type-INTP').groups.all;
  const { container } = render(<ArchetypeResults data={data} seed={123} />);
  expect(
    [...container.querySelectorAll('[data-ambti-letter]')]
      .map((tile) => tile.getAttribute('data-ambti-letter'))
      .join(''),
  ).toBe(data.groups.all.ambti.code);
  const details = container.querySelector('details')!;
  expect(details.open).toBe(false);
  fireEvent.click(screen.getByText(/Coverage & limitations/));
  expect(details.open).toBe(true);
  fireEvent.click(screen.getByRole('tab', { name: /Codex/ }));
  expect(screen.getByLabelText('Type INTP')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'What the shape says' })).toBeTruthy();
  expect(container.querySelectorAll('[data-ambti-letter]')).toHaveLength(4);
});

it.each([0, 4, 5])('gates the AMBTI button at %i parsed sessions', async (parsedSessions) => {
  const onClick = vi.fn();
  render(
    <TooltipProvider>
      <AmbtiButton parsedSessions={parsedSessions} pressed={false} onClick={onClick} />
    </TooltipProvider>,
  );
  const button = screen.getByRole('button', {
    name: 'Open your AMBTI session archetype',
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(parsedSessions < 5);
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(parsedSessions < 5 ? 0 : 1);
  const target = parsedSessions < 5 ? button.parentElement! : button;
  fireEvent.focus(target);
  const tip = await screen.findByRole('tooltip');
  expect(tip.textContent).toContain(
    parsedSessions < 5 ? 'ready once coSlash has parsed at least 5 sessions' : 'Check your Agent MBTI',
  );
});
it('keeps two loading cards and fixed signal rows during calculation', async () => {
  const fetch = vi.fn().mockImplementation(() => new Promise(() => {}));
  vi.stubGlobal('fetch', fetch);
  const { container } = render(<ArchetypeView onBack={() => {}} />);
  expect(screen.getByRole('status').textContent).toContain('Finding the patterns');
  expect(container.querySelectorAll('[data-archetype-replay]')).toHaveLength(1);
  expect(container.querySelectorAll('[data-archetype-type]')).toHaveLength(1);
  expect(container.querySelectorAll('[data-loading-axis]')).toHaveLength(4);
  expect(container.querySelectorAll('[data-loading-signal]')).toHaveLength(15);
  expect(container.querySelectorAll('.archetype-runner')).toHaveLength(4);
  fireEvent.change(screen.getByRole('combobox', { name: 'Archetype window' }), { target: { value: '30' } });
  expect(container.querySelectorAll('[data-loading-signal]')).toHaveLength(15);
});

it('can suppress the shared machine data banner without hiding header controls', () => {
  const props = {
    machines: [{ sourceId: 'ssh', label: 'SSH', state: 'error' as const, complete: false }],
    diagnostics: null,
    onSettings: () => {},
    theme: 'light' as const,
    onThemeChange: () => {},
    themeDisabled: false,
    onRetry: () => {},
    retrying: false,
  };
  const view = render(<CoslashHeader {...props} showMachineBanner={false} />);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
  view.rerender(<CoslashHeader {...props} showMachineBanner />);
  expect(screen.getByRole('alert')).toBeTruthy();
});

it('fits the replay into its budget while preserving relative work and gap durations', () => {
  const model = replay(profile('replay-rounds-6').groups.all, 123);
  model.actions = [];
  model.decisionRounds = [];
  model.rounds = [
    { ...model.rounds[0], work: 10, waitDraw: 5 },
    { ...model.rounds[1], work: 1, waitDraw: null },
  ];
  const schedule = replaySchedule(model);
  expect(schedule.rounds[0].workDuration / schedule.rounds[1].workDuration).toBeCloseTo(10);
  expect(schedule.rounds[0].waitDuration / schedule.rounds[1].workDuration).toBeCloseTo(5);
  expect(schedule.rounds[1].wait).toBeNull();
  for (const n of [1, 6, 20]) {
    model.rounds = Array.from({ length: n }, () => ({
      ...model.rounds[0],
      tools: 120,
      work: 100,
      waitDraw: 120,
    }));
    const result = replaySchedule(model);
    expect(result.steps[result.finale].at + 250).toBeLessThanOrEqual(MAX_REPLAY_MS + 0.001);
    expect(result.steps.every((step, i, steps) => i === 0 || step.at > steps[i - 1].at)).toBe(true);
    expect(result.rounds[0].toolDelay * 120).toBeCloseTo(result.rounds[0].workDuration);
  }
  model.rounds = [{ ...model.rounds[0], tools: 0, work: 0, waitDraw: null }];
  expect(replaySchedule(model).steps.every((step) => Number.isFinite(step.at))).toBe(true);
});
it('copies simple Markdown with the selected scope and exact attribution', async () => {
  let resolve!: () => void;
  const writeText = vi.fn(
    (_text: string) =>
      new Promise<void>((done) => {
        resolve = done;
      }),
  );
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const group = profile('type-INTJ').groups.all;
  render(<AmbtiCard group={group} label="Codex" />);
  const button = screen.getByRole('button', { name: 'Copy AMBTI results as Markdown' }) as HTMLButtonElement;
  fireEvent.click(button);
  expect(button.disabled).toBe(true);
  expect(screen.queryByText('Copied to clipboard')).toBeNull();
  const markdown = writeText.mock.calls[0][0];
  expect(markdown).toBe(archetypeMarkdown(group, 'Codex'));
  expect(markdown).toContain('# Agent MBTI: INTJ — The Architect');
  expect(markdown).toContain(`Codex · ${group.sessions} sessions`);
  expect(markdown.split('\n').at(-1)).toBe('Measured by [coSlash (open-source)](https://coslash.io/local/)');
  await act(async () => resolve());
  expect(screen.getByRole('status').textContent).toBe('Copied to clipboard');
  expect(button.disabled).toBe(false);
  const missing = archetypeMarkdown(profile('availability-axis-unavailable').groups.all);
  expect(missing).toContain('- T/F: not recorded');
});
it('allows retry after clipboard failure and ignores a previous result completion', async () => {
  let reject!: (error: Error) => void;
  const writeText = vi
    .fn()
    .mockRejectedValueOnce(new Error('denied'))
    .mockImplementationOnce(
      () =>
        new Promise<void>((_, fail) => {
          reject = fail;
        }),
    )
    .mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const view = render(<AmbtiCard group={profile('type-INTJ').groups.all} />);
  const button = screen.getByRole('button', { name: 'Copy AMBTI results as Markdown' });
  fireEvent.click(button);
  await screen.findByRole('alert');
  fireEvent.click(button);
  view.rerender(<AmbtiCard group={profile('type-ESTJ').groups.all} />);
  fireEvent.click(button);
  await screen.findByText('Copied to clipboard');
  await act(async () => reject(new Error('old request')));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(writeText.mock.calls[2][0]).toContain('ESTJ');
});

it('follows new steps until the user scrolls or focuses outside the replay', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  vi.spyOn(performance, 'now').mockImplementation(() => Date.now());
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  try {
    const schedule = replaySchedule(replay(profile('replay-rounds-1').groups.all, 1));
    const timing = schedule.rounds[0];
    const { container } = render(
      <div data-archetype-scroll>
        <ArchetypeReplay group={profile('replay-rounds-1').groups.all} />
        <button>Other action</button>
      </div>,
    );
    const page = container.querySelector<HTMLElement>('[data-archetype-scroll]')!;
    Object.defineProperty(page, 'clientHeight', { value: 600 });
    page.getBoundingClientRect = () => ({ bottom: 600 }) as DOMRect;
    const scroll = vi.fn();
    const placeSteps = () =>
      container.querySelectorAll<HTMLElement>('[data-replay-step]').forEach((el) => {
        el.getBoundingClientRect = () => ({ bottom: 900 }) as DOMRect;
        el.scrollIntoView = scroll;
      });
    placeSteps();
    await act(async () => vi.advanceTimersByTime(schedule.steps[timing.prompt].at));
    expect(scroll).toHaveBeenCalledTimes(1);
    fireEvent.wheel(page);
    await act(async () =>
      vi.advanceTimersByTime(schedule.steps[timing.work].at - schedule.steps[timing.prompt].at),
    );
    expect(scroll).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    placeSteps();
    await act(async () => vi.advanceTimersByTime(schedule.steps[timing.prompt].at));
    expect(scroll).toHaveBeenCalledTimes(2);
    fireEvent.focusIn(screen.getByRole('button', { name: 'Other action' }));
    await act(async () =>
      vi.advanceTimersByTime(schedule.steps[timing.work].at - schedule.steps[timing.prompt].at),
    );
    expect(scroll).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});
