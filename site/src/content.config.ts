import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { SECTION_SLUGS } from './data/sections';

const ingredientGroups = z
  .array(z.object({ group: z.string().optional(), items: z.array(z.string()) }))
  .default([]);

// One file per recipe from the original cookbook.
const recipes = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/recipes' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      section: z.enum(SECTION_SLUGS),
      // Other sections that should also list this recipe (the book ran out of room
      // in a section, so a recipe was filed elsewhere). One page, listed in several places.
      also_in: z.array(z.enum(SECTION_SLUGS)).default([]),
      book_order: z.number().int(),
      printed_page: z.number().int().optional(),
      scan: image(),
      // Extra scans when a recipe continues onto the next page.
      more_scans: z.array(image()).default([]),
      // Set on a page that only continues another recipe; it is left out of lists and search.
      continuation_of: z.string().optional(),
      source: z.literal('book'),
      serves: z.string().optional(),
      // pending = not typed yet; draft = typed by Claude, not yet proofread
      transcription_status: z.enum(['pending', 'draft', 'family-reviewed']),
      tags: z.array(z.string()).default([]),
      ingredients: ingredientGroups,
    }),
});

// Recipes the family adds after the book.
const familyAdditions = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/family-additions' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      submitted_by: z.string(), // first name only
      submitted_on: z.coerce.date(),
      section: z.enum(SECTION_SLUGS).optional(),
      serves: z.string().optional(),
      photo: image().optional(),
      // true when the photo is of the recipe card and Claude typed the recipe from it
      typed_from_photo: z.boolean().default(false),
      tags: z.array(z.string()).default([]),
      ingredients: ingredientGroups,
    }),
});

// Approved modifications and dish photos for book recipes.
const submissions = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/submissions' }),
  schema: ({ image }) =>
    z.object({
      recipe: z.string(), // recipe file name without .md
      kind: z.enum(['modification', 'photo']),
      submitted_by: z.string(), // first name only
      submitted_on: z.coerce.date(),
      photo: image().optional(),
      photo_alt: z.string().optional(),
    }),
});

export const collections = { recipes, 'family-additions': familyAdditions, submissions };
