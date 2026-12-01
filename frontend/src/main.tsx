import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CoslashPage } from '@/pages/coslash/CoslashPage';
import './index.css';

const Gallery =
  import.meta.env.DEV && window.location.pathname === '/__dev/archetype-gallery'
    ? lazy(() => import('@/pages/coslash/components/ArchetypeGallery'))
    : null;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TooltipProvider>
      {Gallery ? (
        <Suspense fallback="Loading gallery…">
          <Gallery />
        </Suspense>
      ) : (
        <CoslashPage />
      )}
    </TooltipProvider>
  </StrictMode>,
);
