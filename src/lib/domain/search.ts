export interface CatalogSuggestion {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  productType: "seserahan" | "undangan_digital";
  basePrice: number;
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

export function filterCatalogSuggestions(
  items: CatalogSuggestion[],
  query: string,
  limit = 6
): CatalogSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const matched = items
    .map((item) => {
      const nameLower = item.name.toLowerCase();
      const descLower = item.shortDescription.toLowerCase();
      let rank = 99;
      if (nameLower.startsWith(q)) rank = 0;
      else if (nameLower.includes(q)) rank = 1;
      else if (descLower.includes(q)) rank = 2;
      return { item, rank };
    })
    .filter((entry) => entry.rank < 99)
    .sort((a, b) => a.rank - b.rank || a.item.name.localeCompare(b.item.name, "id"));

  return matched.slice(0, Math.max(1, limit)).map((entry) => entry.item);
}

export function splitHighlightMatches(text: string, query: string): HighlightSegment[] {
  const q = query.trim();
  if (!q || !text) return [{ text, match: false }];

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);
  const qLower = q.toLowerCase();

  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      match: part.toLowerCase() === qLower,
    }));
}
