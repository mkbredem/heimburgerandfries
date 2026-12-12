import { getCollection } from 'astro:content';

export async function bookRecipes() {
  const all = await getCollection('recipes');
  return all.sort((a, b) => a.data.book_order - b.data.book_order);
}

/** Recipes shown in lists, search and previous/next links (continuation pages left out). */
export async function listedRecipes() {
  return (await bookRecipes()).filter((r) => !r.data.continuation_of);
}

/** True when a recipe belongs in a section, either where the book filed it or through also_in. */
export function inSection(r: { data: { section: string; also_in?: string[] } }, slug: string) {
  return r.data.section === slug || (r.data.also_in ?? []).includes(slug);
}

export const recipeUrl = (id: string) => `/recipes/${id}/`;
export const sectionUrl = (slug: string) => `/sections/${slug}/`;
