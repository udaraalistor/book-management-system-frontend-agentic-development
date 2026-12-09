import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Every route renders in the browser. Book data is live, and prerendering would call the API
 * during `ng build` (spec §7.2).
 */
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Client,
  },
];
