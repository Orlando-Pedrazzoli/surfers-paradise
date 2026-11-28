// src/components/admin/SpecificationsEditor.tsx
'use client';

// Atributos livres do produto ("+ Adicionar atributo").
// Grava em `specifications: [{ key, value }]` — aparecem na página do produto
// (secção de especificações) e como filtros na loja.
// Nome e valor sugerem o que já foi usado noutros produtos, para manter a
// escrita igual (ex.: sempre "Material", não "material" / "Materiais").

import { Plus, Trash2 } from 'lucide-react';

export interface Specification {
  key: string;
  value: string;
}

interface SpecificationsEditorProps {
  value: Specification[];
  onChange: (specs: Specification[]) => void;
  /** nome do atributo → valores já usados noutros produtos */
  suggestions?: Record<string, string[]>;
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();

const fieldClass =
  'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#FF6600]';

export default function SpecificationsEditor({
  value,
  onChange,
  suggestions = {},
}: SpecificationsEditorProps) {
  const knownKeys = Object.keys(suggestions);

  const update = (index: number, patch: Partial<Specification>) => {
    onChange(value.map((spec, i) => (i === index ? { ...spec, ...patch } : spec)));
  };

  // Ao sair do campo: alinha com a escrita já usada ("material" → "Material")
  const snapKey = (index: number) => {
    const typed = value[index]?.key.trim() ?? '';
    const match = knownKeys.find(k => norm(k) === norm(typed));
    update(index, { key: match ?? typed.replace(/\s+/g, ' ') });
  };
  const snapValue = (index: number) => {
    const spec = value[index];
    if (!spec) return;
    const typed = spec.value.trim();
    const match = (suggestions[spec.key] ?? []).find(
      v => norm(v) === norm(typed),
    );
    update(index, { value: match ?? typed.replace(/\s+/g, ' ') });
  };

  const add = () => onChange([...value, { key: '', value: '' }]);
  const remove = (index: number) =>
    onChange(value.filter((_, i) => i !== index));

  const duplicateKeys = new Set(
    value
      .map(s => norm(s.key))
      .filter((k, i, arr) => k && arr.indexOf(k) !== i),
  );

  return (
    <div>
      <div className='flex items-baseline justify-between gap-2 mb-2'>
        <h3 className='text-sm font-semibold text-gray-800'>
          Outros atributos
        </h3>
        <span className='text-xs text-gray-400'>
          Aparecem nos filtros da loja e na página do produto
        </span>
      </div>

      {value.length > 0 && (
        <div className='space-y-2 mb-3'>
          <div className='hidden sm:grid grid-cols-[1fr_1fr_auto] gap-2 text-xs font-medium text-gray-500 px-0.5'>
            <span>Nome do atributo</span>
            <span>Valor</span>
            <span className='w-9' />
          </div>

          {value.map((spec, index) => {
            const valueListId = `spec-values-${index}`;
            const isDuplicate = duplicateKeys.has(norm(spec.key));
            return (
              <div key={index}>
                <div className='grid grid-cols-[1fr_1fr_auto] gap-2 items-center'>
                  <input
                    type='text'
                    list='spec-keys'
                    value={spec.key}
                    onChange={e => update(index, { key: e.target.value })}
                    onBlur={() => snapKey(index)}
                    placeholder='Ex: Material'
                    maxLength={40}
                    aria-label='Nome do atributo'
                    className={`${fieldClass} ${isDuplicate ? 'border-red-400' : ''}`}
                  />
                  <input
                    type='text'
                    list={valueListId}
                    value={spec.value}
                    onChange={e => update(index, { value: e.target.value })}
                    onBlur={() => snapValue(index)}
                    placeholder='Ex: Neoprene E7'
                    maxLength={80}
                    aria-label='Valor do atributo'
                    className={fieldClass}
                  />
                  <datalist id={valueListId}>
                    {(suggestions[spec.key] ?? []).map(v => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                  <button
                    type='button'
                    onClick={() => remove(index)}
                    className='p-2 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors'
                    aria-label='Remover atributo'
                    title='Remover'
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
                {isDuplicate && (
                  <p className='mt-1 text-xs text-red-600'>
                    Este atributo já foi adicionado — use só uma linha por
                    atributo.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <datalist id='spec-keys'>
        {knownKeys.map(k => (
          <option key={k} value={k} />
        ))}
      </datalist>

      <button
        type='button'
        onClick={add}
        className='inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#FF6600] border border-dashed border-[#FF6600] rounded-md hover:bg-orange-50 transition-colors'
      >
        <Plus size={16} />
        Adicionar atributo
      </button>
    </div>
  );
}
