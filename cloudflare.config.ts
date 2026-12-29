// Cloudflare settings, read by `cf` and by Astro's adapter (which adds the entrypoint and the KV, images and assets
// bindings itself).
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'site',
    compatibilityDate: '2026-11-10',
    observability: { enabled: true },
    env: {
      GITHUB_TOKEN: bindings.secret(), // for the contributions graph
    },
  },
});
