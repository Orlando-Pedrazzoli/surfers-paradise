// src/app/api/admin/attribute-options/route.ts
// Valores já usados nos atributos de produto (wetsuits), para o formulário
// do admin mostrar as opções criadas com "+ Nova opção" em produtos
// anteriores, ao lado das opções base.

import { NextResponse } from 'next/server';
import connectDB from '@/lib/db/connect';
import Product from '@/lib/models/Product';
import { requireAdminGuard } from '@/lib/auth/guards';

export const dynamic = 'force-dynamic';

const FIELDS = ['wetsuitType', 'gender', 'zipperType'] as const;

export async function GET() {
  try {
    const guard = await requireAdminGuard();
    if (guard.response) return guard.response;

    await connectDB();

    const results = await Promise.all(
      FIELDS.map(field => Product.distinct(field)),
    );

    const options: Record<string, string[]> = {};
    FIELDS.forEach((field, i) => {
      options[field] = (results[i] as unknown[])
        .filter((v): v is string => typeof v === 'string' && v.trim() !== '')
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));
    });

    return NextResponse.json({ success: true, options });
  } catch (error) {
    console.error('GET attribute-options error:', error);
    return NextResponse.json(
      { success: false, error: 'Erro ao carregar opções' },
      { status: 500 },
    );
  }
}
