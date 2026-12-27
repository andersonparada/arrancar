import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type { CobradoSinCajaNiBanco } from '../../servicios/reportes-de-ventas.api';
import { cifra, dinero, texto } from '../reportes-de-cartera/tabla-de-cartera';
import { lineasDelTope } from './lineas-del-tope';
import { nombreDelValor } from './nombres-de-valores';
import { seccionesDelControl } from './secciones-del-control';
import { seccionesDelDinero } from './secciones-del-dinero';
import { seccionesDeRevision } from './secciones-de-revision';
import { seccionesDeDetalle } from './secciones-de-directos';
import { lineaDelPeriodo, seccionDe, type VistaDeReporte } from './vista-de-reporte';

/** En el orden en que se suma y se resta. */
const PASOS_DEL_CUADRE: [keyof CobradoSinCajaNiBanco['cuadre'], string][] = [
  ['saldoAnterior', 'Saldo anterior'],
  ['cobrado', '+ Cobrado en efectivo y cheques'],
  ['anuladoDeRecibosAnteriores', '− Anulado de recibos anteriores'],
  ['rechazadoDeRecibosAnteriores', '− Rechazado de recibos anteriores'],
  ['devueltoEnEfectivo', '− Devuelto en efectivo'],
  ['devolucionesAnterioresAnuladas', '+ Devoluciones anteriores anuladas'],
  ['depositado', '− Recibos incluidos en depósitos'],
  ['depositosAnterioresAnulados', '+ Depósitos anteriores anulados'],
  ['diferenciaPorRevisar', 'Diferencia por revisar'],
  ['valoresPorDepositar', '= Recibos por depositar'],
];

const CONTROLES: [keyof CobradoSinCajaNiBanco['control'], string][] = [
  ['cobrosAutoaprobados', 'Cobros autoaprobados'],
  ['devolucionesAutoaprobadas', 'Devoluciones autoaprobadas'],
  ['devolucionesAnuladas', 'Devoluciones anuladas'],
  ['recibosAnuladosSinOtraPersona', 'Recibos anulados sin otra persona'],
  ['faltantesAlDepositar', 'Faltantes al depositar'],
  ['sobrantesAlDepositar', 'Sobrantes al depositar'],
  ['devolucionesDelDueno', 'Devoluciones hechas por el dueño sin otra persona'],
  ['sinHojaDelDueno', 'Sin hoja firmada archivada, del dueño'],
  ['sinHojaDeLosDemas', 'Sin hoja firmada archivada, las demás'],
];

const porClase = ({ totalesPorClase }: CobradoSinCajaNiBanco) =>
  seccionDe(
    'Formal y de control',
    [texto('clase', 'Clase'), dinero('cobros', 'Cobros'), dinero('contado', 'Contado sin caja')],
    (['formal', 'control'] as const).map((clase) => ({
      celdas: {
        clase: nombreDelValor('', 'clase', clase),
        cobros: totalesPorClase[clase].cobros,
        contado: totalesPorClase[clase].contadoSinCaja,
      },
    })),
  );

const resumenes = (reporte: CobradoSinCajaNiBanco) => [
  seccionDe(
    'Cuadre de los recibos',
    [texto('concepto', 'Concepto'), dinero('monto', 'Monto')],
    PASOS_DEL_CUADRE.map(([clave, concepto]) => ({
      celdas: { concepto, monto: reporte.cuadre[clave] },
      esTotal: clave === 'valoresPorDepositar',
    })),
  ),
  seccionDe(
    'Para revisar',
    [texto('concepto', 'Qué revisar'), texto('cantidad', 'Cantidad'), dinero('total', 'Total')],
    CONTROLES.map(([clave, concepto]) => ({
      celdas: { concepto, cantidad: String(reporte.control[clave].cantidad), total: reporte.control[clave].total },
    })),
  ),
  seccionDe(
    'Cobrado por medio',
    [texto('medio', 'Medio'), dinero('total', 'Total')],
    Object.entries(reporte.totalesPorMedio).map(([medio, total]) => ({
      celdas: { medio: NOMBRES_DE_MEDIO[medio as keyof typeof NOMBRES_DE_MEDIO] ?? medio, total },
    })),
  ),
  porClase(reporte),
];

const totales = (reporte: CobradoSinCajaNiBanco) => [
  cifra('Valores por depositar', reporte.valoresPorDepositar, true),
  cifra('Efectivo y cheques del período', reporte.efectivoYChequesDelPeriodo),
  cifra('Devuelto en efectivo', reporte.totalDevueltoEnEfectivo),
  cifra('Devuelto por otros medios', reporte.totalDevueltoPorOtrosMedios),
  cifra('Devuelto sin recibo por depositar', reporte.devueltoSinReciboPorDepositar),
  cifra('Contado sin caja (neto)', reporte.contadoSinCaja.neto),
];

function lineaDelContado({ contadoSinCaja: { total, anulado, devuelto, neto } }: CobradoSinCajaNiBanco): string {
  return `Ventas de contado sin caja: ${formatearMonto(total)}; anulado en el período: ${formatearMonto(anulado)}; devuelto: ${formatearMonto(devuelto)}; neto: ${formatearMonto(neto)}. Lo que sigue guardado entra en los valores por depositar.`;
}

export function vistaDeDirectos(reporte: CobradoSinCajaNiBanco): VistaDeReporte {
  return {
    titulo: 'Cobrado sin caja ni banco',
    lineas: [lineaDelPeriodo(reporte.desde, reporte.hasta), ...lineasDelTope(reporte.topeDirecto)],
    parcial: reporte.contadoSinCaja.parcial,
    avisos: [...reporte.avisos, lineaDelContado(reporte)],
    totales: totales(reporte),
    secciones: [
      ...seccionesDelDinero(reporte),
      ...seccionesDelControl(reporte),
      ...resumenes(reporte),
      ...seccionesDeRevision(reporte.revision, formatearFecha(reporte.hasta)),
      ...seccionesDeDetalle(reporte, formatearFecha),
    ],
  };
}
