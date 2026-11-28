// src/lib/services/specFacets.ts
// Facets dos atributos livres (`specifications`) para a sidebar da loja.
// Counts contextuais: cada atributo ignora o seu próprio filtro.

import Product from '@/lib/models/Product';
import { specConditions, type SpecSelection } from '@/lib/utils/specFilters';

export interface SpecFacet {
  key: string;
  values: { value: string; count: number }[];
}

const withSpecs = (
  match: Record<string, unknown>,
  selection: SpecSelection,
  exceptKey?: string,
) => {
  const conds = specConditions(selection, exceptKey);
  return conds.length > 0 ? { ...match, $and: conds } : match;
};

/**
 * @param baseMatch $match SEM os filtros de specs (ObjectIds já convertidos)
 * @param selection specs selecionados (de parseSpecs)
 */
export async function aggregateSpecFacets(
  baseMatch: Record<string, unknown>,
  selection: SpecSelection,
): Promise<SpecFacet[]> {
  // Atributos presentes no contexto (sem os filtros de specs)
  const keyRows: { _id: string }[] = await Product.aggregate([
    { $match: baseMatch },
    { $unwind: '$specifications' },
    { $match: { 'specifications.key': { $nin: ['', null] } } },
    { $group: { _id: '$specifications.key' } },
  ]);

  const keys = keyRows
    .map(r => String(r._id).trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const facets = await Promise.all(
    keys.map(async key => {
      const rows: { _id: string; count: number }[] = await Product.aggregate([
        { $match: withSpecs(baseMatch, selection, key) },
        { $unwind: '$specifications' },
        {
          $match: {
            'specifications.key': key,
            'specifications.value': { $nin: ['', null] },
          },
        },
        // 1 contagem por produto, mesmo que repita o par
        {
          $group: {
            _id: { value: '$specifications.value', product: '$_id' },
          },
        },
        { $group: { _id: '$_id.value', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]);
      return {
        key,
        values: rows.map(r => ({ value: String(r._id), count: r.count })),
      };
    }),
  );

  return facets.filter(f => f.values.length > 0);
}

export { withSpecs };
