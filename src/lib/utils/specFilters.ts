// src/lib/utils/specFilters.ts
// Filtros por atributos livres do produto (`specifications: [{ key, value }]`),
// criados pelo admin em "+ Adicionar atributo".
//
// Na URL vão num único parâmetro `specs`, para caber no mesmo fluxo dos
// outros filtros (um valor por atributo):
//   ?specs=Material::Neoprene E7||Costura::Selada e colada

const PAIR_SEP = '||';
const KV_SEP = '::';

export type SpecSelection = Record<string, string>;

export function parseSpecs(raw: string | null | undefined): SpecSelection {
  const result: SpecSelection = {};
  if (!raw) return result;
  for (const pair of raw.split(PAIR_SEP)) {
    const idx = pair.indexOf(KV_SEP);
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    const value = pair.slice(idx + KV_SEP.length).trim();
    if (key && value) result[key] = value;
  }
  return result;
}

export function serializeSpecs(selection: SpecSelection): string | undefined {
  const parts = Object.entries(selection)
    .filter(([k, v]) => k && v)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}${KV_SEP}${v}`);
  return parts.length > 0 ? parts.join(PAIR_SEP) : undefined;
}

/** Marca/desmarca um valor (clicar no mesmo valor desmarca) */
export function toggleSpec(
  raw: string | null | undefined,
  key: string,
  value: string,
): string | undefined {
  const selection = parseSpecs(raw);
  if (selection[key] === value) delete selection[key];
  else selection[key] = value;
  return serializeSpecs(selection);
}

/** Condições Mongo: o produto tem TODOS os pares selecionados */
export function specConditions(
  selection: SpecSelection,
  exceptKey?: string,
): Record<string, unknown>[] {
  return Object.entries(selection)
    .filter(([key]) => key !== exceptKey)
    .map(([key, value]) => ({
      specifications: { $elemMatch: { key, value } },
    }));
}
