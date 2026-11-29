import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  ReporteDeArqueos,
  ReporteDeEstadoDeFondos,
  ReporteDePendientes,
  ReporteDeReposiciones,
  ReporteSinDocumento,
  SituacionDelDocumento,
} from '../../servicios/tipos-de-reportes';

export interface TotalDelReporte {
  etiqueta: string;
  valor: string;
  /** Resalta la cifra principal. */
  destacado?: boolean;
}

const plural = (cantidad: number, uno: string, varios: string): string => (cantidad === 1 ? uno : varios);

/** Las cifras de arriba de CC-R1 y CC-R3: el total y lo deducible y no deducible. */
function totalesDeComprobantes(
  total: Omit<ReporteDePendientes['total'], 'porResolver'> & { porResolver?: number },
  por: { titulo: string; unidad: [string, string] },
): TotalDelReporte[] {
  const porResolver = total.porResolver ?? 0;
  return [
    { etiqueta: por.titulo, valor: formatearMonto(total.total), destacado: true },
    { etiqueta: 'Deducible', valor: formatearMonto(total.deducible) },
    { etiqueta: 'No deducible', valor: formatearMonto(total.noDeducible) },
    { etiqueta: plural(total.cantidad, ...por.unidad), valor: String(total.cantidad) },
    ...(porResolver > 0 ? [{ etiqueta: 'Facturas anuladas por resolver', valor: String(porResolver) }] : []),
  ];
}

const TEXTOS_DE_SITUACION = { por_resolver: 'Por resolver', en_disputa: 'En disputa', resuelto: 'Resuelta' } as const;

/** Lo que se lee junto a un comprobante cuyo emisor anuló la factura; `null` si no la anuló. */
export const textoDeLaSituacion = (situacion: SituacionDelDocumento | null): string | null =>
  situacion ? `Factura anulada por el emisor · ${TEXTOS_DE_SITUACION[situacion]}` : null;

/** Cuántos comprobantes de un fondo esperan que se resuelva su factura anulada, para decirlo en su encabezado. */
export const avisoDeLosPorResolver = (porResolver: number): string | null =>
  porResolver > 0 ? `${porResolver} con la factura anulada por resolver: no dan crédito fiscal.` : null;

export const totalesDePendientes = ({ total }: ReporteDePendientes): TotalDelReporte[] =>
  totalesDeComprobantes(total, { titulo: 'Pendiente de reponer', unidad: ['Comprobante', 'Comprobantes'] });

export const totalesSinDocumento = ({ total }: ReporteSinDocumento): TotalDelReporte[] =>
  totalesDeComprobantes(total, { titulo: 'Gastado sin documento fiscal', unidad: ['Comprobante', 'Comprobantes'] });

/** Las cifras de arriba de CC-R2: lo repuesto y cuánto de eso es deducible. */
export const totalesDeReposiciones = ({ total }: ReporteDeReposiciones): TotalDelReporte[] =>
  totalesDeComprobantes(total, { titulo: 'Repuesto en el período', unidad: ['Reposición', 'Reposiciones'] });

/** Las cifras de arriba de CC-R4: lo que había en los fondos al corte. */
export function totalesDeEstadoDeFondos({ total, fondos }: ReporteDeEstadoDeFondos): TotalDelReporte[] {
  return [
    { etiqueta: 'Monto de los fondos', valor: formatearMonto(total.monto), destacado: true },
    { etiqueta: 'Efectivo esperado', valor: formatearMonto(total.efectivoEsperado) },
    { etiqueta: 'Pendiente de reponer', valor: formatearMonto(total.pendienteDeReponer) },
    { etiqueta: 'Vales abiertos', valor: formatearMonto(total.valesAbiertos) },
    { etiqueta: plural(fondos.length, 'Fondo', 'Fondos'), valor: String(fondos.length) },
  ];
}

/** Las cifras de arriba de CC-R5: cuántos arqueos y cuánto faltó y sobró. */
export function totalesDeArqueos({ total }: ReporteDeArqueos): TotalDelReporte[] {
  return [
    { etiqueta: 'Faltantes', valor: formatearMonto(total.faltantes), destacado: true },
    { etiqueta: 'Sobrantes', valor: formatearMonto(total.sobrantes) },
    { etiqueta: plural(total.cantidad, 'Arqueo', 'Arqueos'), valor: String(total.cantidad) },
  ];
}
