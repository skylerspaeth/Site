import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Travel posts. `countries` (ISO 3166-1 alpha-2) lights up the map.
const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    photo: image().optional(), // the post's one thumbnail photo (path relative to the post); shown square
    date: z.coerce.date(),
    countries: z.array(z.string().length(2))
  })
});

// Photo series: one folder each, its index.md beside its photos; the URL is the folder name. Photos are named by file
// name only ('./' optional) and aren't imported: they're served from R2, and `pnpm photos` records their sizes.
const file = z.string().transform((name) => name.replace(/^\.\//, ''));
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
