// src/app/api/admin/attribute-options/route.ts
// Valores já usados nos atributos de produto, para o formulário do admin:
//  - options: opções criadas com "+ Nova opção" (Tipo, Gênero, Entrada)
//  - specifications: atributos criados com "+ Adicionar atributo" e os
//    valores já usados em cada um (sugestões ao preencher)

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

    // Atributos livres ("+ Adicionar atributo"): nome → valores já usados
    const specRows: { _id: string; values: string[] }[] =
      await Product.aggregate([
        { $unwind: '$specifications' },
        {
          $match: {
            'specifications.key': { $nin: ['', null] },
            'specifications.value': { $nin: ['', null] },
          },
        },
        {
          $group: {
            _id: '$specifications.key',
            values: { $addToSet: '$specifications.value' },
          },
        },
      ]);

    const specifications: Record<string, string[]> = {};
    for (const row of specRows.sort((a, b) =>
      String(a._id).localeCompare(String(b._id), 'pt-BR'),
    )) {
      specifications[String(row._id)] = row.values
        .map(String)
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));
    }

    return NextResponse.json({ success: true, options, specifications });
  } catch (error) {
    console.error('GET attribute-options error:', error);
    return NextResponse.json(
      { success: false, error: 'Erro ao carregar opções' },
      { status: 500 },
    );
  }
}
