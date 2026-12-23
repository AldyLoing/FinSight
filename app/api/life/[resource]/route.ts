import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, getAuthUser } from '@/lib/db-server';
import { parseBody, parseQuery } from '@/lib/api';
import { listQuery } from '@/lib/life/resources';
import { findResource, lifeError } from '@/lib/life/server';

type Context = { params: { resource: string } };

export async function GET(req: NextRequest, { params }: Context) {
  try {
    const supabase = createServerClient();
    const user = await getAuthUser(supabase);
    const resource = findResource(params.resource);
    const { from, to } = parseQuery(req, listQuery);

    let query = supabase.from(resource.table).select(resource.select ?? '*').eq('user_id', user.id).limit(1000);
    if (resource.dateColumn && from) query = query.gte(resource.dateColumn, from);
    if (resource.dateColumn && to) query = query.lte(resource.dateColumn, to);
    for (const [column, ascending] of resource.order) query = query.order(column, { ascending });

    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json({ items: data }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return lifeError(error);
  }
}

export async function POST(req: NextRequest, { params }: Context) {
  try {
    const supabase = createServerClient();
    const user = await getAuthUser(supabase);
    const resource = findResource(params.resource);
    const row = { ...(await parseBody(req, resource.create)), user_id: user.id };

    const table = supabase.from(resource.table);
    const write = resource.onConflict ? table.upsert(row, { onConflict: resource.onConflict }) : table.insert(row);
    const { data, error } = await write.select().single();
    if (error) throw error;
    return NextResponse.json({ item: data }, { status: 201 });
  } catch (error) {
    return lifeError(error);
  }
}
