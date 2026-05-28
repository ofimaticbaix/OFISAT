import { supabase } from '../supabase';
import type { Organization } from '../../types/database';

// Campos editables desde el frontend. plan / trial_ends_at / slug están
// protegidos por el trigger protect_organization_billing (migración 0014).
export type OrganizationPatch = Partial<
  Pick<
    Organization,
    | 'name'
    | 'cif'
    | 'direccion'
    | 'cp'
    | 'poblacion'
    | 'provincia'
    | 'pais'
    | 'email_facturacion'
    | 'telefono'
    | 'iban'
    | 'logo_url'
    | 'pie_factura'
    | 'avisos_serie_default'
    | 'facturas_serie_default'
    | 'facturas_iva_default'
  >
>;

export const updateOrganization = async (id: string, patch: OrganizationPatch) => {
  const { data, error } = await supabase
    .from('organizations')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Organization;
};
