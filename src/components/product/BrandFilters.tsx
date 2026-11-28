// src/components/product/BrandFilters.tsx
'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

interface FacetItem {
  _id: string;
  name: string;
  slug: string;
  count: number;
}

interface BrandFacets {
  categories: FacetItem[];
  subcategories: FacetItem[];
  priceRange: { min: number; max: number };
}

interface BrandFiltersProps {
  brandId: string;
  /** slug da categoria-raiz selecionada (?category=) */
  selectedCategory?: string;
  /** _id da subcategoria selecionada (?subcategory=) */
  selectedSubcategory?: string;
  minPrice?: string;
  maxPrice?: string;
  onFilterChange: (filters: {
    category?: string;
    subcategory?: string;
    minPrice?: string;
    maxPrice?: string;
  }) => void;
  onClearFilters: () => void;
}

/**
 * Filtros da página de marca (/marca/[slug]).
 * Mostra só as categorias/subcategorias onde a marca tem produtos,
 * com counts reais (via /api/products/facets-brand).
 */
export default function BrandFilters({
  brandId,
  selectedCategory = '',
  selectedSubcategory = '',
  minPrice = '',
  maxPrice = '',
  onFilterChange,
  onClearFilters,
}: BrandFiltersProps) {
  const [facets, setFacets] = useState<BrandFacets | null>(null);
  const [activeCategory, setActiveCategory] = useState<{
    _id: string;
    name: string;
    slug: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCategories, setShowCategories] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [localMin, setLocalMin] = useState(minPrice);
  const [localMax, setLocalMax] = useState(maxPrice);

  useEffect(() => {
    setLocalMin(minPrice);
    setLocalMax(maxPrice);
  }, [minPrice, maxPrice]);

  useEffect(() => {
    if (!brandId) return;
    let cancelled = false;

    const fetchFacets = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ brand: brandId });
        if (selectedCategory) params.set('categorySlug', selectedCategory);
        if (selectedSubcategory) params.set('subcategory', selectedSubcategory);
        if (minPrice) params.set('minPrice', minPrice);
        if (maxPrice) params.set('maxPrice', maxPrice);

        const res = await fetch(`/api/products/facets-brand?${params}`);
        const data = await res.json();
        if (cancelled) return;
        if (data.success) {
          setFacets(data.facets);
          setActiveCategory(data.activeCategory);
        } else {
          setFacets(null);
          setActiveCategory(null);
        }
      } catch {
        if (!cancelled) setFacets(null);
        console.error('Erro ao carregar filtros da marca');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchFacets();
    return () => {
      cancelled = true;
    };
  }, [brandId, selectedCategory, selectedSubcategory, minPrice, maxPrice]);

  const hasActiveFilters = Boolean(
    selectedCategory || selectedSubcategory || minPrice || maxPrice,
  );

  const categories = facets?.categories ?? [];
  const subcategories = facets?.subcategories ?? [];
  const priceRange = facets?.priceRange;

  // Categoria ativa = a selecionada ou, se a marca só tiver uma
  // categoria-raiz, essa (a API já resolve) → mostra as subcategorias dela
  const showingSubs = Boolean(activeCategory) && subcategories.length > 0;

  const itemClass = (active: boolean, strong = false) =>
    `flex items-center justify-between gap-2 w-full text-left text-sm py-1.5 px-2 rounded transition-colors ${
      active
        ? 'text-[#FF6600] font-semibold bg-orange-50'
        : `text-gray-600 hover:text-gray-900 hover:bg-gray-50 ${strong ? 'font-medium text-gray-700' : ''}`
    }`;

  const Count = ({ n }: { n: number }) => (
    <span className='text-xs text-gray-400 flex-shrink-0'>({n})</span>
  );

  const renderCategoryList = () => {
    if (loading && !facets) {
      return (
        <div className='space-y-2 py-1 px-2'>
          {[0, 1, 2, 3].map(i => (
            <div key={i} className='h-4 bg-gray-100 rounded animate-pulse' />
          ))}
        </div>
      );
    }

    // Categoria ativa (selecionada ou única) → "Ver tudo" + subcategorias
    if (showingSubs && activeCategory) {
      const rootCount =
        categories.find(c => c._id === activeCategory._id)?.count ?? 0;
      return (
        <div className='space-y-1'>
          {selectedCategory && categories.length > 1 && (
            <button
              onClick={() =>
                onFilterChange({ category: undefined, subcategory: undefined })
              }
              className='flex items-center gap-1 text-xs text-gray-500 hover:text-[#FF6600] px-2 pb-1'
            >
              ← Todas as categorias
            </button>
          )}
          <button
            onClick={() =>
              onFilterChange({
                category:
                  categories.length === 1 ? undefined : activeCategory.slug,
                subcategory: undefined,
              })
            }
            className={itemClass(!selectedSubcategory, true)}
          >
            <span className='truncate'>Ver tudo</span>
            <Count n={rootCount} />
          </button>
          {subcategories.map(sub => (
            <button
              key={sub._id}
              onClick={() =>
                onFilterChange({
                  category: activeCategory.slug,
                  subcategory:
                    selectedSubcategory === sub._id ? undefined : sub._id,
                })
              }
              className={itemClass(selectedSubcategory === sub._id)}
            >
              <span className='truncate'>{sub.name}</span>
              <Count n={sub.count} />
            </button>
          ))}
        </div>
      );
    }

    if (categories.length === 0) {
      return (
        <p className='text-sm text-gray-400 px-2 py-1'>
          Nenhuma categoria disponível
        </p>
      );
    }

    // Lista de categorias-raiz da marca
    return (
      <div className='space-y-1'>
        {categories.map(cat => (
          <button
            key={cat._id}
            onClick={() =>
              onFilterChange({
                category: selectedCategory === cat.slug ? undefined : cat.slug,
                subcategory: undefined,
              })
            }
            className={itemClass(selectedCategory === cat.slug)}
          >
            <span className='truncate'>{cat.name}</span>
            <Count n={cat.count} />
          </button>
        ))}
      </div>
    );
  };

  // Secção de categorias só aparece se houver escolha real
  const showCategorySection =
    loading ||
    categories.length > 1 ||
    showingSubs ||
    Boolean(selectedCategory || selectedSubcategory);

  const sectionTitle =
    showingSubs && activeCategory ? activeCategory.name : 'Categorias';

  return (
    <aside className='w-full'>
      {hasActiveFilters && (
        <button
          onClick={onClearFilters}
          className='flex items-center gap-1 text-sm text-[#FF6600] hover:text-[#e55b00] mb-4 font-medium'
        >
          <X size={14} />
          Limpar filtros
        </button>
      )}

      {showCategorySection && (
        <div className='border-b border-gray-200 pb-4 mb-4'>
          <button
            onClick={() => setShowCategories(!showCategories)}
            className='flex items-center justify-between w-full text-sm font-bold text-gray-900 uppercase mb-3'
          >
            {sectionTitle}
            {showCategories ? (
              <ChevronUp size={16} />
            ) : (
              <ChevronDown size={16} />
            )}
          </button>
          {showCategories && (
            <div className='max-h-80 overflow-y-auto'>
              {renderCategoryList()}
            </div>
          )}
        </div>
      )}

      <div className='pb-4'>
        <button
          onClick={() => setShowPrice(!showPrice)}
          className='flex items-center justify-between w-full text-sm font-bold text-gray-900 uppercase mb-3'
        >
          Preço
          {showPrice ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {showPrice && (
          <div className='space-y-3'>
            <div className='flex items-center gap-2'>
              <input
                type='number'
                inputMode='decimal'
                placeholder={
                  priceRange?.min ? `Min ${Math.floor(priceRange.min)}` : 'Min'
                }
                value={localMin}
                onChange={e => setLocalMin(e.target.value)}
                className='w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6600]'
              />
              <span className='text-gray-400 text-sm'>—</span>
              <input
                type='number'
                inputMode='decimal'
                placeholder={
                  priceRange?.max ? `Max ${Math.ceil(priceRange.max)}` : 'Max'
                }
                value={localMax}
                onChange={e => setLocalMax(e.target.value)}
                className='w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6600]'
              />
            </div>
            <button
              onClick={() =>
                onFilterChange({
                  minPrice: localMin || undefined,
                  maxPrice: localMax || undefined,
                })
              }
              className='w-full py-1.5 bg-gray-900 text-white text-sm font-medium rounded hover:bg-gray-800 transition-colors'
            >
              Filtrar
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
