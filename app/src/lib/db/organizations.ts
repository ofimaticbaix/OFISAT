import { supabase } from '../supabase';
import type { Organization } from '../../types/database';

export const updateOrganization = async (
  id: string,
  patch: Partial<Pick<Organization, 'name' | 'cif'>>
) => {
  const { data, error } = await supabase
    .from('organizations')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Organization;
};
