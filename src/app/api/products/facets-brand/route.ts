// src/app/api/products/facets-brand/route.ts
import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db/connect';
import Product from '@/lib/models/Product';
import Category from '@/lib/models/Category';

export const dynamic = 'force-dynamic';

/**
 * GET /api/products/facets-brand?brand=<id>&categorySlug=<slug>&subcategory=<id>&minPrice=&maxPrice=
 *
 * Facets contextuais da página de marca (/marca/[slug]).
 * Só devolve categorias/subcategorias onde a marca TEM produtos publicados,
 * com counts reais.
 *
 * Retorna:
 *   {
 *     success: true,
 *     facets: {
 *       categories:    [{ _id, name, slug, count }],  // categorias-raiz
 *       subcategories: [{ _id, name, slug, count }],  // da categoria ativa
 *       priceRange:    { min, max }
 *     },
 *     activeCategory: { _id, name, slug } | null,     // categoria-raiz em uso
 *     total
 *   }
 *
 * "Categoria ativa" = a selecionada (categorySlug) ou, se a marca só tiver
 * produtos numa categoria-raiz, essa única categoria — assim as
 * subcategorias aparecem logo de início.
 */

type Id = mongoose.Types.ObjectId;

interface CatDoc {
  _id: Id;
  name: string;
  slug: string;
  parent?: Id | null;
  level?: number;
  order?: number;
}

const toId = (v: string): Id | null =>
  mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(v) : null;

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const brandId = toId(searchParams.get('brand') || '');
    const categorySlug = searchParams.get('categorySlug') || '';
    const subcategoryId = toId(searchParams.get('subcategory') || '');
    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');

    if (!brandId) {
      return NextResponse.json(
        { success: false, error: 'Marca inválida' },
        { status: 400 },
      );
    }

    // ═══ Árvore de categorias (para mapear subcategoria → raiz) ═══
    const allCats = (await Category.find({ isActive: true })
      .select('name slug parent level order')
      .lean()) as unknown as CatDoc[];

    const catById = new Map(allCats.map(c => [String(c._id), c]));
    const rootOf = (id: unknown): CatDoc | null => {
      let cat = catById.get(String(id));
      // Sobe até à raiz (protege contra ciclos com limite de profundidade)
      for (let i = 0; cat && cat.parent && i < 5; i++) {
        const parent = catById.get(String(cat.parent));
        if (!parent) break;
        cat = parent;
      }
      return cat ?? null;
    };

    // ═══ Filtro base: produtos online da marca ═══
    const base: Record<string, unknown> = {
      isActive: true,
      isPublishedOnline: true,
      isMainVariant: true,
      brand: brandId,
    };

    const priceFilter: Record<string, number> = {};
    if (minPrice) priceFilter.$gte = parseFloat(minPrice);
    if (maxPrice) priceFilter.$lte = parseFloat(maxPrice);
    const withPrice =
      Object.keys(priceFilter).length > 0
        ? { ...base, price: priceFilter }
        : base;

    // ═══ Categorias-raiz com counts (ignora categoria/subcategoria) ═══
    const byCategory: { _id: Id; count: number }[] = await Product.aggregate([
      { $match: withPrice },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);

    const rootCounts = new Map<string, { cat: CatDoc; count: number }>();
    for (const row of byCategory) {
      const root = rootOf(row._id);
      if (!root) continue;
      const key = String(root._id);
      const prev = rootCounts.get(key);
      rootCounts.set(key, {
        cat: root,
        count: (prev?.count || 0) + row.count,
      });
    }

    const categories = [...rootCounts.values()]
      .sort(
        (a, b) =>
          (a.cat.order ?? 0) - (b.cat.order ?? 0) ||
          a.cat.name.localeCompare(b.cat.name, 'pt-BR'),
      )
      .map(({ cat, count }) => ({
        _id: String(cat._id),
        name: cat.name,
        slug: cat.slug,
        count,
      }));

    // ═══ Categoria ativa ═══
    let activeRoot: CatDoc | null = null;
    if (categorySlug) {
      const selected = allCats.find(c => c.slug === categorySlug);
      activeRoot = selected ? rootOf(selected._id) : null;
    } else if (categories.length === 1) {
      activeRoot = catById.get(categories[0]._id) ?? null;
    }

    // ═══ Subcategorias da categoria ativa com counts ═══
    let subcategories: {
      _id: string;
      name: string;
      slug: string;
      count: number;
    }[] = [];

    if (activeRoot) {
      const childIds = allCats
        .filter(c => String(c.parent) === String(activeRoot!._id))
        .map(c => c._id);

      const bySub: { _id: Id; count: number }[] = await Product.aggregate([
        {
          $match: {
            ...withPrice,
            category: { $in: [activeRoot._id, ...childIds] },
            subcategory: { $ne: null, $exists: true },
          },
        },
        { $group: { _id: '$subcategory', count: { $sum: 1 } } },
      ]);

      subcategories = bySub
        .map(row => {
          const cat = catById.get(String(row._id));
          return cat ? { cat, count: row.count } : null;
        })
        .filter((x): x is { cat: CatDoc; count: number } => x !== null)
        .sort(
          (a, b) =>
            (a.cat.order ?? 0) - (b.cat.order ?? 0) ||
            a.cat.name.localeCompare(b.cat.name, 'pt-BR'),
        )
        .map(({ cat, count }) => ({
          _id: String(cat._id),
          name: cat.name,
          slug: cat.slug,
          count,
        }));
    }

    // ═══ Faixa de preço (marca + categoria/subcategoria, sem preço) ═══
    const scoped: Record<string, unknown> = { ...base };
    if (activeRoot && categorySlug) {
      const childIds = allCats
        .filter(c => String(c.parent) === String(activeRoot!._id))
        .map(c => c._id);
      scoped.category = { $in: [activeRoot._id, ...childIds] };
    }
    if (subcategoryId) scoped.subcategory = subcategoryId;

    const [priceAgg, total] = await Promise.all([
      Product.aggregate([
        { $match: scoped },
        {
          $group: {
            _id: null,
            min: { $min: '$price' },
            max: { $max: '$price' },
          },
        },
      ]),
      Product.countDocuments(
        Object.keys(priceFilter).length > 0
          ? { ...scoped, price: priceFilter }
          : scoped,
      ),
    ]);

    const priceRange =
      priceAgg.length > 0
        ? { min: priceAgg[0].min || 0, max: priceAgg[0].max || 0 }
        : { min: 0, max: 0 };

    return NextResponse.json({
      success: true,
      facets: { categories, subcategories, priceRange },
      activeCategory: activeRoot
        ? {
            _id: String(activeRoot._id),
            name: activeRoot.name,
            slug: activeRoot.slug,
          }
        : null,
      total,
    });
  } catch (error) {
    console.error('GET facets-brand error:', error);
    const message =
      error instanceof Error ? error.message : 'Erro ao buscar filtros';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
