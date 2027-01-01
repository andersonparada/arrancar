/** «Registrar su factura» de una venta ya anotada, sin Vue: lo que falta y lo que se manda. */
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { EleccionDeMes, MesDeLasVentas, VentaPorLigar } from '@/modulos/core/utilidades/ventas-anotadas';
import { faltaParaLigar, respuestaDeSi } from '@/modulos/core/utilidades/ventas-anotadas';
import type { SuFacturaPedida } from '../../servicios/su-factura.api';
import { errorDeAutorizacion, type FacturaEnEdicion } from '../venta-con-factura/edicion-de-factura';

export interface MesEscogido {
  mes: EleccionDeMes;
  motivo: string;
  hayQueElegir: boolean;
}

/** La venta como la entienden las reglas del mes: cuenta el día en que se entregó. */
export const comoVentaPorLigar = (venta: { id: string }, entregadaEl: string): VentaPorLigar => ({
  ventaId: venta.id,
  numero: '',
  fecha: entregadaEl,
  totalCentavos: 0,
  condicion: 'contado',
  motivo: null,
});

const OBLIGATORIOS: [keyof FacturaEnEdicion, string][] = [
  ['fechaDeEmision', 'Escriba la fecha de emisión.'],
  ['tipoDte', 'Elija el tipo que trae impreso la factura.'],
  ['serie', 'Escriba la serie.'],
  ['numero', 'Escriba el número.'],
  ['autorizacion', 'Escriba la autorización.'],
];

export function faltaDeSuFactura(
  factura: FacturaEnEdicion,
  venta: VentaPorLigar,
  { meses, escogido }: { meses: MesDeLasVentas; escogido: MesEscogido },
): string | null {
  const falta = OBLIGATORIOS.find(([campo]) => !String(factura[campo] ?? '').trim());
  if (falta) return falta[1];
  if (factura.fechaDeEmision < venta.fecha) {
    return `La venta se entregó el ${formatearFecha(venta.fecha)}: la factura no puede ser de antes.`;
  }
  return errorDeAutorizacion(factura.autorizacion) ?? faltaParaLigar({ ids: [venta.ventaId], ...escogido }, meses);
}

export function datosDeSuFactura(
  factura: FacturaEnEdicion,
  { meses, escogido }: { meses: MesDeLasVentas; escogido: MesEscogido },
): SuFacturaPedida {
  const { ventasAnotadas: _, ...delMes } = respuestaDeSi({ ids: [], ...escogido }, meses);
  return {
    tipoDte: factura.tipoDte as SuFacturaPedida['tipoDte'],
    serie: factura.serie.trim(),
    numero: factura.numero.trim(),
    autorizacion: factura.autorizacion.trim(),
    fechaDeEmision: factura.fechaDeEmision,
    ...delMes,
  };
}
