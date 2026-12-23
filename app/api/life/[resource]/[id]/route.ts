import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient, getAuthUser } from '@/lib/db-server';
import { ApiError, parseBody } from '@/lib/api';
import { findResource, lifeError } from '@/lib/life/server';

type Context = { params: { resource: string; id: string } };

export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const supabase = createServerClient();
    const user = await getAuthUser(supabase);
    const resource = findResource(params.resource);
    const id = z.string().uuid().parse(params.id);
    const body = await parseBody(req, resource.create.partial());
    if (!Object.keys(body).length) throw new ApiError(400, 'Tidak ada perubahan.');

    const { data, error } = await supabase.from(resource.table).update(body)
      .eq('id', id).eq('user_id', user.id).select().single();
    if (error) throw error;
    return NextResponse.json({ item: data });
  } catch (error) {
    return lifeError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  try {
    const supabase = createServerClient();
    const user = await getAuthUser(supabase);
    const resource = findResource(params.resource);
    const id = z.string().uuid().parse(params.id);

    const { error } = await supabase.from(resource.table).delete().eq('id', id).eq('user_id', user.id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    return lifeError(error);
  }
}
