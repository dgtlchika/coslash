import { ArchetypeResults } from '@/pages/coslash/components/ArchetypeView';
import type { ArchetypeResponse } from '@/pages/coslash/lib/archetype';

const fixtures = import.meta.glob<ArchetypeResponse>(
  '../../../../../collector/internal/archetype/testdata/profiles/*.json',
  { eager: true, import: 'default' },
);
export default function ArchetypeGallery() {
  const only = new URLSearchParams(window.location.search).get('profile');
  return (
    <div className="space-y-8 p-4">
      {Object.entries(fixtures)
        .filter(([path]) => only == null || path.endsWith(`/${only}.json`))
        .map(([path, data]) => (
          <div key={path} data-profile={path.split('/').at(-1)?.replace('.json', '')}>
            <h1 className="pb-4 text-xl font-semibold">{path.split('/').at(-1)}</h1>
            <div className="flex flex-wrap gap-6">
              {['light', 'dark'].flatMap((theme) =>
                [400, 1120].map((width) => (
                  <div
                    key={`${theme}-${width}`}
                    className={theme === 'dark' ? 'dark' : ''}
                    style={{ width, maxWidth: '100%' }}
                  >
                    <div
                      className="coslash-shell bg-coslash-bg text-coslash-ink rounded-2xl p-4"
                      data-theme={theme}
                      data-width={width}
                    >
                      <ArchetypeResults data={data} seed={123} />
                    </div>
                  </div>
                )),
              )}
            </div>
          </div>
        ))}
    </div>
  );
}
