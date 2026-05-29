// Tipos derivados de las migraciones Supabase (Phase 1: hand-written;
// future: re-generar con `supabase gen types typescript`).

export type Role = 'admin' | 'supervisor' | 'oficina' | 'tecnico';

export type Plan = 'trial' | 'starter' | 'pro' | 'enterprise';

export type AvisoEstado =
  | 'pendiente'
  | 'asignado'
  | 'en_curso'
  | 'completado'
  | 'facturado'
  | 'cancelado';

export type AvisoPrioridad = 'baja' | 'normal' | 'alta' | 'urgente';

export type AvisoTipo =
  | 'reparacion'
  | 'instalacion'
  | 'mantenimiento'
  | 'presupuesto'
  | 'urgencia';

export type AvisoModalidad = 'facturable' | 'mantenimiento' | 'garantia';

export interface Organization {
  id: string;
  slug: string;
  name: string;
  cif: string | null;
  // Dirección fiscal
  direccion: string | null;
  cp: string | null;
  poblacion: string | null;
  provincia: string | null;
  pais: string | null;
  // Contacto facturación
  email_facturacion: string | null;
  telefono: string | null;
  // Identidad bancaria
  iban: string | null;
  // Branding PDF
  logo_url: string | null;
  pie_factura: string | null;
  // Configuración de facturación
  avisos_serie_default: string;
  facturas_serie_default: string;
  facturas_iva_default: number;
  // Plan / billing (read-only desde frontend)
  plan: Plan;
  trial_ends_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  org_id: string;
  email: string;
  nombre: string;
  apellidos: string | null;
  telefono: string | null;
  role: Role;
  activo: boolean;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Cliente {
  id: string;
  org_id: string;
  razon_social: string;
  cif: string;
  contacto_principal: string | null;
  telefono: string;
  movil: string | null;
  whatsapp: string | null;
  telefono_otro: string | null;
  email: string | null;
  direccion: string;
  poblacion: string;
  cp: string;
  provincia: string | null;
  pais: string;
  forma_pago: string;
  iva_aplicable: number;
  tiene_mantenimiento: boolean;
  notas: string | null;
  archivado: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface Maquina {
  id: string;
  org_id: string;
  cliente_id: string;
  marca: string;
  modelo: string;
  numero_serie: string | null;
  tiene_mantenimiento: boolean;
  ubicacion: string | null;
  direccion: string;
  poblacion: string;
  cp: string | null;
  notas: string | null;
  archivado: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface Aviso {
  id: string;
  org_id: string;
  serie: string;
  numero: number;
  cliente_id: string;
  direccion_servicio: string | null;
  poblacion_servicio: string | null;
  cp_servicio: string | null;
  tipo: AvisoTipo;
  modalidad: AvisoModalidad;
  prioridad: AvisoPrioridad;
  estado: AvisoEstado;
  descripcion: string;
  observaciones_internas: string | null;
  marca: string | null;
  modelo: string | null;
  numero_serie: string | null;
  maquina_id: string | null;
  fecha_creacion: string;
  fecha_prevista: string | null;
  fecha_servicio: string | null;
  hora_inicio: string | null;
  hora_fin: string | null;
  completed_at: string | null;
  tecnico_id_principal: string | null;
  tecnico_id_secundario: string | null;
  firma_url: string | null;
  fotos_urls: string[];
  trabajo_realizado: string | null;
  materiales_usados: string | null;
  total_sin_iva: number;
  iva_aplicado: number;
  total_con_iva: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface AvisoLinea {
  id: string;
  aviso_id: string;
  org_id: string;
  orden: number;
  concepto: string;
  cantidad: number;
  precio_unitario: number;
  descuento_pct: number;
  iva_pct: number;
  total: number;
  created_at: string;
}

export interface AvisoPieza {
  id: string;
  aviso_id: string;
  org_id: string;
  orden: number;
  concepto: string;
  codigo: string | null;
  cantidad: number;
  unidad: string | null;
  notas: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface Factura {
  id: string;
  org_id: string;
  serie: string;
  numero: number;
  cliente_id: string;
  cliente_razon_social: string;
  cliente_cif: string | null;
  cliente_direccion: string | null;
  base_imponible: number;
  iva_pct: number;
  iva_importe: number;
  total: number;
  pagada: boolean;
  fecha_pago: string | null;
  fecha_emision: string;
  fecha_vencimiento: string | null;
  forma_pago: string;
  pdf_url: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}
