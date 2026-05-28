import { supabase } from '../supabase';
import type { Factura } from '../../types/database';
import { getAviso, listLineasAviso } from './avisos';

export interface FacturaWithRelations extends Factura {
  cliente?: { id: string; razon_social: string; cif: string | null } | null;
}

export const listFacturas = async (
  params: { pagada?: boolean; limit?: number; offset?: number } = {},
) => {
  const limit = params.limit ?? 50;
  const offset = params.offset ?? 0;
  let query = supabase
    .from('facturas')
    .select('*, cliente:clientes(id, razon_social, cif)', { count: 'exact' });
  if (params.pagada !== undefined) query = query.eq('pagada', params.pagada);
  query = query
    .order('fecha_emision', { ascending: false })
    .range(offset, offset + limit - 1);
  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: (data ?? []) as FacturaWithRelations[], total: count ?? 0 };
};

export const getFactura = async (id: string) => {
  const { data, error } = await supabase
    .from('facturas')
    .select('*, cliente:clientes(*)')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as FacturaWithRelations;
};

export const listLineasFactura = async (facturaId: string) => {
  const { data, error } = await supabase
    .from('factura_lineas')
    .select('*')
    .eq('factura_id', facturaId)
    .order('orden');
  if (error) throw error;
  return data ?? [];
};

export const generarFacturaDesdeAvisos = async (
  avisoIds: string[],
  orgId: string,
  userId: string
) => {
  if (avisoIds.length === 0) throw new Error('Selecciona al menos un aviso');

  // Cargar el cliente completo (necesitamos iva_aplicable + forma_pago para snapshot).
  const primero = await getAviso(avisoIds[0]);
  if (!primero.cliente) throw new Error('El aviso no tiene cliente asociado');
  const clienteId = primero.cliente_id;

  const { data: clienteCompleto, error: errCli } = await supabase
    .from('clientes')
    .select('*')
    .eq('id', clienteId)
    .single();
  if (errCli) throw errCli;
  const cliente = clienteCompleto as {
    id: string;
    razon_social: string;
    cif: string | null;
    direccion: string;
    forma_pago: string;
    iva_aplicable: number;
  };

  // Verificar que todos los avisos son del mismo cliente y son facturables.
  for (const avisoId of avisoIds) {
    const av = await getAviso(avisoId);
    if (av.cliente_id !== clienteId)
      throw new Error('Todos los avisos deben pertenecer al mismo cliente');
    if (av.modalidad !== 'facturable')
      throw new Error(
        `El aviso ${av.serie}-${av.numero} es de modalidad "${av.modalidad}" y no se puede facturar al cliente final.`,
      );
  }

  const lineasAcum: Array<{ aviso_id: string; concepto: string; cantidad: number; precio_unitario: number; descuento_pct: number; iva_pct: number; total: number }> = [];
  for (const avisoId of avisoIds) {
    const lineasAv = await listLineasAviso(avisoId);
    lineasAv.forEach((l) =>
      lineasAcum.push({
        aviso_id: avisoId,
        concepto: l.concepto,
        cantidad: l.cantidad,
        precio_unitario: l.precio_unitario,
        descuento_pct: l.descuento_pct,
        iva_pct: l.iva_pct,
        total: l.total,
      })
    );
  }

  // Base imponible se calcula sin IVA; el IVA se aplica al final usando el
  // tipo del cliente (snapshot). El iva_pct de cada línea se respeta como
  // metadato, pero el cálculo del total de factura usa el IVA del cliente.
  const baseImponible = lineasAcum.reduce(
    (acc, l) => acc + l.cantidad * l.precio_unitario * (1 - l.descuento_pct / 100),
    0
  );
  const ivaPct = cliente.iva_aplicable;
  const ivaImporte = baseImponible * (ivaPct / 100);
  const total = baseImponible + ivaImporte;

  const { data: factura, error } = await supabase
    .from('facturas')
    .insert({
      org_id: orgId,
      cliente_id: clienteId,
      cliente_razon_social: cliente.razon_social,
      cliente_cif: cliente.cif,
      cliente_direccion: cliente.direccion,
      forma_pago: cliente.forma_pago, // snapshot del cliente en el momento de emitir
      base_imponible: Number(baseImponible.toFixed(2)),
      iva_pct: ivaPct,
      iva_importe: Number(ivaImporte.toFixed(2)),
      total: Number(total.toFixed(2)),
      created_by: userId,
    })
    .select()
    .single();
  if (error) throw error;

  // Insertar líneas
  if (lineasAcum.length > 0) {
    await supabase.from('factura_lineas').insert(
      lineasAcum.map((l, i) => ({
        factura_id: (factura as Factura).id,
        org_id: orgId,
        orden: i,
        concepto: l.concepto,
        cantidad: l.cantidad,
        precio_unitario: l.precio_unitario,
        descuento_pct: l.descuento_pct,
        iva_pct: l.iva_pct,
        total: l.total,
      }))
    );
  }

  // Pivote factura↔avisos
  await supabase.from('factura_avisos').insert(
    avisoIds.map((avisoId) => ({ factura_id: (factura as Factura).id, aviso_id: avisoId }))
  );

  // Marcar avisos como facturados
  await supabase.from('avisos').update({ estado: 'facturado' }).in('id', avisoIds);

  return factura as Factura;
};

export const marcarPagada = async (id: string) => {
  const { error } = await supabase
    .from('facturas')
    .update({ pagada: true, fecha_pago: new Date().toISOString().slice(0, 10) })
    .eq('id', id);
  if (error) throw error;
};
