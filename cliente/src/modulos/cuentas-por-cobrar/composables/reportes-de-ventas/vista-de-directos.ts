import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type { CobradoSinCajaNiBanco } from '../../servicios/reportes-de-ventas.api';
import { cifra, dinero, texto } from '../reportes-de-cartera/tabla-de-cartera';
import { seccionesDeDetalle } from './secciones-de-directos';
import { lineaDelPeriodo, seccionDe, type VistaDeReporte } from './vista-de-reporte';

/** En el orden en que se suma y se resta. */
const PASOS_DEL_CUADRE: [keyof CobradoSinCajaNiBanco['cuadre'], string][] = [
  ['saldoAnterior', 'Saldo anterior'],
  ['cobrado', '+ Cobrado en efectivo y cheques'],
  ['anuladoDeRecibosAnteriores', '− Anulado de recibos anteriores'],
  ['devueltoEnEfectivo', '− Devuelto en efectivo'],
  ['devolucionesAnterioresAnuladas', '+ Devoluciones anteriores anuladas'],
  ['depositado', '− Depositado'],
  ['depositosAnterioresAnulados', '+ Depósitos anteriores anulados'],
  ['diferenciaPorRevisar', 'Diferencia por revisar'],
  ['valoresPorDepositar', '= Valores por depositar'],
];

const CONTROLES: [keyof CobradoSinCajaNiBanco['control'], string][] = [
  ['devolucionesAutoaprobadas', 'Devoluciones autoaprobadas'],
  ['devolucionesAnuladas', 'Devoluciones anuladas'],
  ['recibosAnuladosSinOtraPersona', 'Recibos anulados sin otra persona'],
  ['faltantesAlDepositar', 'Faltantes al depositar'],
  ['sobrantesAlDepositar', 'Sobrantes al depositar'],
];

const resumenes = ({ cuadre, control, totalesPorMedio }: CobradoSinCajaNiBanco) => [
  seccionDe(
    'Cómo se llega a los valores por depositar',
    [texto('concepto', 'Concepto'), dinero('monto', 'Monto')],
    PASOS_DEL_CUADRE.map(([clave, concepto]) => ({
      celdas: { concepto, monto: cuadre[clave] },
      esTotal: clave === 'valoresPorDepositar',
    })),
  ),
  seccionDe(
    'Para revisar',
    [texto('concepto', 'Qué revisar'), texto('cantidad', 'Cantidad'), dinero('total', 'Total')],
    CONTROLES.map(([clave, concepto]) => ({
      celdas: { concepto, cantidad: String(control[clave].cantidad), total: control[clave].total },
    })),
  ),
  seccionDe(
    'Cobrado por medio',
    [texto('medio', 'Medio'), dinero('total', 'Total')],
    Object.entries(totalesPorMedio).map(([medio, total]) => ({
      celdas: { medio: NOMBRES_DE_MEDIO[medio as keyof typeof NOMBRES_DE_MEDIO] ?? medio, total },
    })),
  ),
];

const totales = (reporte: CobradoSinCajaNiBanco) => [
  cifra('Valores por depositar', reporte.valoresPorDepositar, true),
  cifra('Efectivo y cheques del período', reporte.efectivoYChequesDelPeriodo),
  cifra('Devuelto en efectivo', reporte.totalDevueltoEnEfectivo),
  cifra('Devuelto por otros medios', reporte.totalDevueltoPorOtrosMedios),
  cifra('Devuelto sin recibo por depositar', reporte.devueltoSinReciboPorDepositar),
  cifra('Contado sin caja (neto)', reporte.contadoSinCaja.neto),
];

function lineaDelContado({ contadoSinCaja: { total, anulado, neto } }: CobradoSinCajaNiBanco): string {
  return `Ventas de contado sin caja: ${formatearMonto(total)}; anulado en el período: ${formatearMonto(anulado)}; neto: ${formatearMonto(neto)}. No entran en los valores por depositar.`;
}

export function vistaDeDirectos(reporte: CobradoSinCajaNiBanco): VistaDeReporte {
  return {
    titulo: 'Cobrado sin caja ni banco',
    lineas: [lineaDelPeriodo(reporte.desde, reporte.hasta)],
    parcial: reporte.contadoSinCaja.parcial,
    avisos: [...reporte.avisos, lineaDelContado(reporte)],
    totales: totales(reporte),
    secciones: [...resumenes(reporte), ...seccionesDeDetalle(reporte, formatearFecha)],
  };
}
