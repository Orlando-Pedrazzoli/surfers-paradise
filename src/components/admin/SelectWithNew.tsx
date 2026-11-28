// src/components/admin/SelectWithNew.tsx
'use client';

// <select> com a opção "+ Nova opção…" no fim. Ao escolhê-la aparece um
// campo para escrever a opção nova; ela fica selecionada no produto e, depois
// de gravado, passa a aparecer na lista para os produtos seguintes (vem de
// /api/admin/attribute-options via `extraValues`).

import { useState, useRef, useEffect } from 'react';
import { Plus, Check, X } from 'lucide-react';

const NEW_OPTION = '__new__';

interface Option {
  value: string;
  label: string;
}

interface SelectWithNewProps {
  value: string;
  onChange: (value: string) => void;
  /** Opções base (slug + label amigável), sem o placeholder */
  baseOptions: Option[];
  /** Valores já usados noutros produtos (inclui os criados pelo admin) */
  extraValues?: string[];
  placeholder?: string;
  newOptionPlaceholder?: string;
  className?: string;
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();

export default function SelectWithNew({
  value,
  onChange,
  baseOptions,
  extraValues = [],
  placeholder = '— Selecionar —',
  newOptionPlaceholder = 'Escreva a nova opção',
  className = '',
}: SelectWithNewProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [created, setCreated] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);

  // Opções extra = usadas noutros produtos + criadas agora + valor atual,
  // sem repetir as opções base
  const baseValues = new Set(baseOptions.map(o => o.value));
  const extras = [...new Set([...extraValues, ...created, value])]
    .filter(v => v && !baseValues.has(v))
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const allOptions: Option[] = [
    ...baseOptions,
    ...extras.map(v => ({ value: v, label: v })),
  ];

  const confirmNew = () => {
    const text = draft.trim().replace(/\s+/g, ' ');
    if (!text) return;
    // Se já existe (pelo valor ou pelo label), reaproveita em vez de duplicar
    const existing = allOptions.find(
      o => norm(o.value) === norm(text) || norm(o.label) === norm(text),
    );
    if (existing) {
      onChange(existing.value);
    } else {
      setCreated(prev => [...prev, text]);
      onChange(text);
    }
    setDraft('');
    setAdding(false);
  };

  const cancelNew = () => {
    setDraft('');
    setAdding(false);
  };

  const fieldClass =
    'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#FF6600]';

  if (adding) {
    return (
      <div className={`flex items-center gap-1.5 ${className}`}>
        <input
          ref={inputRef}
          type='text'
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            // Enter não pode submeter o formulário do produto
            if (e.key === 'Enter') {
              e.preventDefault();
              confirmNew();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              cancelNew();
            }
          }}
          placeholder={newOptionPlaceholder}
          maxLength={60}
          className={fieldClass}
        />
        <button
          type='button'
          onClick={confirmNew}
          disabled={!draft.trim()}
          className='flex-shrink-0 p-2 rounded-md bg-[#FF6600] text-white hover:bg-[#e55b00] disabled:opacity-40 disabled:cursor-not-allowed'
          aria-label='Adicionar opção'
          title='Adicionar'
        >
          <Check size={18} />
        </button>
        <button
          type='button'
          onClick={cancelNew}
          className='flex-shrink-0 p-2 rounded-md border border-gray-300 text-gray-500 hover:bg-gray-50'
          aria-label='Cancelar'
          title='Cancelar'
        >
          <X size={18} />
        </button>
      </div>
    );
  }

  return (
    <div className={className}>
      <select
        value={value}
        onChange={e => {
          if (e.target.value === NEW_OPTION) setAdding(true);
          else onChange(e.target.value);
        }}
        className={fieldClass}
      >
        <option value=''>{placeholder}</option>
        {baseOptions.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {extras.length > 0 && (
          <optgroup label='Outras opções'>
            {extras.map(v => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </optgroup>
        )}
        <option value={NEW_OPTION}>+ Nova opção…</option>
      </select>
      {extras.includes(value) && created.includes(value) && (
        <p className='mt-1 flex items-center gap-1 text-xs text-[#FF6600]'>
          <Plus size={12} />
          Nova opção — fica disponível depois de gravar o produto
        </p>
      )}
    </div>
  );
}
