// Published at /recipes-index.json. The Google Apps Script that publishes
// approved family submissions uses it to match "Which recipe?" to a recipe.
// Family Additions are listed with ids starting "fa-"; their family versions and
// photos are filed under that id.
import { getCollection } from 'astro:content';
import { listedRecipes } from '../lib/recipes';

export async function GET() {
  const recipes = await listedRecipes();
  const additions = await getCollection('family-additions');
  const body = [
    ...recipes.map((r) => ({ id: r.id, title: r.data.title })),
    ...additions.map((a) => ({ id: `fa-${a.id}`, title: a.data.title })),
  ];
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
}
