import { Document, Page, Text, View, StyleSheet, Image, pdf } from '@react-pdf/renderer';
import type { Factura, Organization } from '../../types/database';

// ── Tipos auxiliares (locales al PDF) ──────────────────────────

export interface FacturaPdfLinea {
  orden: number;
  concepto: string;
  cantidad: number;
  precio_unitario: number;
  descuento_pct: number;
  iva_pct: number;
  total: number;
}

export interface FacturaPdfCliente {
  razon_social: string;
  cif: string | null;
  direccion: string | null;
  cp: string | null;
  poblacion: string | null;
  provincia: string | null;
}

export interface FacturaPdfData {
  factura: Pick<
    Factura,
    | 'serie'
    | 'numero'
    | 'fecha_emision'
    | 'fecha_vencimiento'
    | 'forma_pago'
    | 'base_imponible'
    | 'iva_importe'
    | 'total'
    | 'cliente_razon_social'
    | 'cliente_cif'
    | 'cliente_direccion'
    | 'pagada'
    | 'fecha_pago'
  >;
  cliente: FacturaPdfCliente | null;
  organizacion: Organization;
  lineas: FacturaPdfLinea[];
}

// ── Helpers ──────────────────────────────────────────────────

const fmtEur = (n: number): string =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);

const fmtDate = (iso: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const fmtNum = (n: number, decimals = 2): string =>
  new Intl.NumberFormat('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);

const fmtIban = (iban: string | null): string => {
  if (!iban) return '';
  return iban.replace(/(.{4})/g, '$1 ').trim();
};

const FORMA_PAGO_LABELS: Record<string, string> = {
  contado: 'Contado',
  transferencia: 'Transferencia',
  '15': '15 días',
  '30': '30 días',
  '60': '60 días',
  '90': '90 días',
};

// ── Estilos ──────────────────────────────────────────────────

const COLORS = {
  ink: '#1c1917',
  soft: '#57534e',
  mute: '#a8a29e',
  brand: '#ea580c',
  brandSoft: '#fff7ed',
  border: '#e7e5e4',
  paid: '#16a34a',
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingHorizontal: 36,
    paddingBottom: 64,
    fontSize: 9.5,
    fontFamily: 'Helvetica',
    color: COLORS.ink,
    lineHeight: 1.4,
  },
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  emisorBlock: {
    maxWidth: '60%',
  },
  emisorLogo: {
    width: 100,
    height: 36,
    objectFit: 'contain',
    marginBottom: 8,
  },
  emisorName: {
    fontSize: 13,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 2,
  },
  emisorLine: {
    fontSize: 9,
    color: COLORS.soft,
  },
  documentBlock: {
    alignItems: 'flex-end',
    textAlign: 'right',
  },
  documentLabel: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.mute,
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  documentNumber: {
    fontSize: 16,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.brand,
    marginBottom: 4,
  },
  paidBadge: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.paid,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  // Meta row
  metaRow: {
    flexDirection: 'row',
    marginBottom: 20,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  metaCell: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.mute,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  metaValue: {
    fontSize: 9,
    color: COLORS.ink,
  },
  // Cliente
  clienteBlock: {
    marginBottom: 22,
  },
  sectionLabel: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.mute,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  clienteName: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 2,
  },
  clienteLine: {
    fontSize: 9,
    color: COLORS.soft,
  },
  // Tabla líneas
  tableHead: {
    flexDirection: 'row',
    backgroundColor: COLORS.brandSoft,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 4,
    marginBottom: 2,
  },
  tableHeadCell: {
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.brand,
    letterSpacing: 1,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
    borderColor: COLORS.border,
  },
  tableCell: {
    fontSize: 9,
  },
  // Columnas
  col_concepto: { flex: 4 },
  col_cantidad: { flex: 1, textAlign: 'right' },
  col_precio: { flex: 1.3, textAlign: 'right' },
  col_descuento: { flex: 1, textAlign: 'right' },
  col_iva: { flex: 0.8, textAlign: 'right' },
  col_total: { flex: 1.4, textAlign: 'right' },
  // Totales
  totalsBlock: {
    marginTop: 14,
    alignSelf: 'flex-end',
    width: '55%',
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  totalsLabel: {
    fontSize: 9.5,
    color: COLORS.soft,
  },
  totalsValue: {
    fontSize: 9.5,
    fontFamily: 'Helvetica-Bold',
  },
  totalsBig: {
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: COLORS.ink,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  totalsBigLabel: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
  },
  totalsBigValue: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.brand,
  },
  // Footer
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 36,
    right: 36,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingTop: 8,
  },
  footerText: {
    fontSize: 8,
    color: COLORS.soft,
    lineHeight: 1.4,
  },
  ibanLine: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.ink,
    marginBottom: 3,
  },
});

// ── Documento ───────────────────────────────────────────────

export const FacturaPdfDocument = ({ data }: { data: FacturaPdfData }) => {
  const { factura, cliente, organizacion: org, lineas } = data;

  const emisorAddress = [
    org.direccion,
    [org.cp, org.poblacion].filter(Boolean).join(' '),
    [org.provincia, org.pais].filter(Boolean).join(', '),
  ]
    .filter((s) => s && s.trim().length > 0)
    .join('  ·  ');

  const clienteAddress = [
    cliente?.direccion ?? factura.cliente_direccion,
    [cliente?.cp, cliente?.poblacion].filter(Boolean).join(' '),
    cliente?.provincia,
  ]
    .filter((s) => s && s.trim().length > 0)
    .join('\n');

  const formaPagoLabel = FORMA_PAGO_LABELS[factura.forma_pago] ?? factura.forma_pago;
  const ibanFormateado = fmtIban(org.iban);
  const numeroDoc = `${factura.serie}-${String(factura.numero).padStart(4, '0')}`;

  return (
    <Document
      title={`Factura ${numeroDoc}`}
      author={org.name}
      subject={`Factura para ${factura.cliente_razon_social}`}
    >
      <Page size="A4" style={styles.page}>
        {/* ── Cabecera ── */}
        <View style={styles.header}>
          <View style={styles.emisorBlock}>
            {org.logo_url ? <Image src={org.logo_url} style={styles.emisorLogo} /> : null}
            <Text style={styles.emisorName}>{org.name}</Text>
            {org.cif ? <Text style={styles.emisorLine}>CIF: {org.cif}</Text> : null}
            {emisorAddress ? <Text style={styles.emisorLine}>{emisorAddress}</Text> : null}
            {org.email_facturacion || org.telefono ? (
              <Text style={styles.emisorLine}>
                {[org.email_facturacion, org.telefono].filter(Boolean).join('  ·  ')}
              </Text>
            ) : null}
          </View>
          <View style={styles.documentBlock}>
            <Text style={styles.documentLabel}>FACTURA</Text>
            <Text style={styles.documentNumber}>{numeroDoc}</Text>
            {factura.pagada ? <Text style={styles.paidBadge}>PAGADA</Text> : null}
          </View>
        </View>

        {/* ── Meta: fechas + forma pago ── */}
        <View style={styles.metaRow}>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>FECHA EMISIÓN</Text>
            <Text style={styles.metaValue}>{fmtDate(factura.fecha_emision)}</Text>
          </View>
          {factura.fecha_vencimiento ? (
            <View style={styles.metaCell}>
              <Text style={styles.metaLabel}>VENCIMIENTO</Text>
              <Text style={styles.metaValue}>{fmtDate(factura.fecha_vencimiento)}</Text>
            </View>
          ) : null}
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>FORMA DE PAGO</Text>
            <Text style={styles.metaValue}>{formaPagoLabel}</Text>
          </View>
          {factura.pagada && factura.fecha_pago ? (
            <View style={styles.metaCell}>
              <Text style={styles.metaLabel}>FECHA DE PAGO</Text>
              <Text style={[styles.metaValue, { color: COLORS.paid }]}>
                {fmtDate(factura.fecha_pago)}
              </Text>
            </View>
          ) : null}
        </View>

        {/* ── Cliente ── */}
        <View style={styles.clienteBlock}>
          <Text style={styles.sectionLabel}>FACTURAR A</Text>
          <Text style={styles.clienteName}>{factura.cliente_razon_social}</Text>
          {factura.cliente_cif ? (
            <Text style={styles.clienteLine}>CIF: {factura.cliente_cif}</Text>
          ) : null}
          {clienteAddress ? (
            <Text style={[styles.clienteLine, { marginTop: 2 }]}>{clienteAddress}</Text>
          ) : null}
        </View>

        {/* ── Tabla líneas ── */}
        <View style={styles.tableHead}>
          <Text style={[styles.tableHeadCell, styles.col_concepto]}>CONCEPTO</Text>
          <Text style={[styles.tableHeadCell, styles.col_cantidad]}>CANT.</Text>
          <Text style={[styles.tableHeadCell, styles.col_precio]}>PRECIO</Text>
          <Text style={[styles.tableHeadCell, styles.col_descuento]}>DTO. %</Text>
          <Text style={[styles.tableHeadCell, styles.col_iva]}>IVA %</Text>
          <Text style={[styles.tableHeadCell, styles.col_total]}>TOTAL</Text>
        </View>
        {lineas.map((l, i) => (
          <View key={i} style={styles.tableRow} wrap={false}>
            <Text style={[styles.tableCell, styles.col_concepto]}>{l.concepto}</Text>
            <Text style={[styles.tableCell, styles.col_cantidad]}>{fmtNum(l.cantidad, l.cantidad % 1 === 0 ? 0 : 2)}</Text>
            <Text style={[styles.tableCell, styles.col_precio]}>{fmtEur(l.precio_unitario)}</Text>
            <Text style={[styles.tableCell, styles.col_descuento]}>
              {l.descuento_pct > 0 ? `${fmtNum(l.descuento_pct)}%` : '—'}
            </Text>
            <Text style={[styles.tableCell, styles.col_iva]}>{fmtNum(l.iva_pct)}%</Text>
            <Text style={[styles.tableCell, styles.col_total, { fontFamily: 'Helvetica-Bold' }]}>
              {fmtEur(l.total)}
            </Text>
          </View>
        ))}

        {/* ── Totales ── */}
        <View style={styles.totalsBlock}>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Base imponible</Text>
            <Text style={styles.totalsValue}>{fmtEur(factura.base_imponible)}</Text>
          </View>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>IVA</Text>
            <Text style={styles.totalsValue}>{fmtEur(factura.iva_importe)}</Text>
          </View>
          <View style={styles.totalsBig}>
            <Text style={styles.totalsBigLabel}>TOTAL A PAGAR</Text>
            <Text style={styles.totalsBigValue}>{fmtEur(factura.total)}</Text>
          </View>
        </View>

        {/* ── Footer fijo ── */}
        <View style={styles.footer} fixed>
          {ibanFormateado ? (
            <Text style={styles.ibanLine}>Cuenta para transferencia: {ibanFormateado}</Text>
          ) : null}
          {org.pie_factura ? <Text style={styles.footerText}>{org.pie_factura}</Text> : null}
        </View>
      </Page>
    </Document>
  );
};

// ── Generación + descarga (cliente browser) ─────────────────

export const downloadFacturaPdf = async (data: FacturaPdfData): Promise<void> => {
  const numeroDoc = `${data.factura.serie}-${String(data.factura.numero).padStart(4, '0')}`;
  const safeCliente = (data.factura.cliente_razon_social || 'cliente')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .toLowerCase()
    .slice(0, 40);
  const filename = `factura-${numeroDoc}-${safeCliente}.pdf`;

  const blob = await pdf(<FacturaPdfDocument data={data} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Liberar memoria tras un pequeño delay (Safari)
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};
