export function stemWord(w: string): string {
  w = w.toLowerCase();
  // Words ending in 'sses' -> remove 'es' (e.g. 'businesses' -> 'business', 'classes' -> 'class')
  if (w.endsWith('sses')) return w.slice(0, -2);
  // Words ending in 'ss' are singular (e.g. 'business', 'fitness', 'wellness', 'express')
  if (w.endsWith('ss')) return w;
  // -ies -> -y (e.g. 'agencies' -> 'agency', 'companies' -> 'company', 'nurseries' -> 'nursery')
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  // -ches, -shes, -xes, -zes -> remove -es (e.g. 'coaches' -> 'coach', 'boxes' -> 'box')
  if (/(?:ches|shes|xes|zes)$/.test(w) && w.length > 4) return w.slice(0, -2);
  // regular -s ending (e.g. 'builders' -> 'builder', 'doctors' -> 'doctor', 'dealers' -> 'dealer')
  if (w.endsWith('s') && !w.endsWith('us') && !w.endsWith('is') && !w.endsWith('os') && w.length > 3) {
    return w.slice(0, -1);
  }
  return w;
}

/**
 * Creates a normalized stem key for comparison:
 * lowercase, stripped of punctuation, and every word stemmed (so "Builders" and "Builder" both have key "builder").
 */
export function categoryKey(str: unknown): string {
  if (typeof str !== 'string') return '';
  const words = str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.map(stemWord).join(' ');
}

const toTitleCase = (cleaned: string): string => {
  return cleaned
    .toLowerCase()
    .replace(/(^|[\s(\-/])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
};

/**
 * Normalizes a category name:
 * 1. Checks built-in list:
 *    - exact case-insensitive match ("builders" -> "Builders")
 *    - singular/plural stem match ("builder" -> "Builders", "plumbers" -> "Plumber")
 * 2. Checks existing categories (provided):
 *    - If an existing category already exists (e.g. "Builder" or "Solar Installer"),
 *      an alternative singular/plural ("Builders" or "Solar Installers") maps to that existing category.
 * 3. Otherwise formats as clean Title Case.
 */
export const normalizeCategoryName = (raw: unknown, existingCategories?: readonly string[]): string => {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  const lower = cleaned.toLowerCase();
  const key = categoryKey(cleaned);

  if (existingCategories && existingCategories.length > 0) {
    // Exact match in existing
    for (const ex of existingCategories) {
      if (typeof ex === 'string' && ex.trim().toLowerCase() === lower) {
        return ex.trim();
      }
    }
    // Singular / plural stem match in existing
    for (const ex of existingCategories) {
      if (typeof ex === 'string' && categoryKey(ex) === key) {
        return ex.trim();
      }
    }
  }

  return toTitleCase(cleaned);
};

/**
 * Deduplicates category names case-insensitively AND singular/plural-insensitively,
 * preserving built-in or existing canonical naming, sorted A to Z.
 */
export const mergeCategoryNames = (fromData: readonly string[]): string[] => {
  const byKey = new Map<string, string>();
  for (const raw of fromData) {
    const name = normalizeCategoryName(raw);
    if (!name) continue;
    const key = categoryKey(name);
    if (!byKey.has(key)) {
      byKey.set(key, name);
    }
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
};
