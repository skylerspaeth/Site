import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Posts and series are each one folder, its index.md beside its photos. Photos are named by file name ('./' optional)
// and aren't imported: they're served from R2, and `pnpm photos` records their sizes (see src/lib/media.ts).
const file = z.string().transform((name) => name.replace(/^\.\//, ''));

// Travel posts. `countries` (ISO 3166-1 alpha-2) lights up the map.
const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    photo: file.optional(), // the post's one thumbnail photo; shown square
    date: z.coerce.date(),
    countries: z.array(z.string().length(2))
  })
});

// Photo series; the URL is the folder name.
const series = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/series' }),
  schema: z.object({
    title: z.string(),
    emoji: z.string(), // not part of the name: shown on its own line
    order: z.number(), // display order on the Photos page
    cover: file.optional(),
    hoverCover: file.optional(), // fades in over the cover on hover
    photos: z.array(z.object({ src: file, caption: z.string().optional() })).default([])
  })
});

export const collections = { posts, series };
