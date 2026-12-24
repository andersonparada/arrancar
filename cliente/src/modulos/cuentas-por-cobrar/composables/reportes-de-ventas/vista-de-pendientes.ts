import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { TEXTO_DE_TRAMO } from '../../textos-de-depositos';
import type { EfectivoSinDepositar, TramoDeAntiguedad } from '../../servicios/tipos-de-depositos';
import { cifra, dinero, entero, fecha, filasDe, texto } from '../reportes-de-cartera/tabla-de-cartera';
import { lineaDelPeriodo, seccionDe, type VistaDeReporte } from './vista-de-reporte';

const COLUMNAS = [
  texto('numeroImpreso', 'Recibo'),
  fecha('fecha', 'Fecha'),
  texto('clienteNombre', 'Cliente'),
  texto('registradoPor', 'Cobró'),
  entero('dias', 'Días sin depositar'),
  texto('antiguedad', 'Antigüedad'),
  dinero('monto', 'Monto'),
];

const porTramo = ({ porTramo: tramos }: EfectivoSinDepositar) =>
  seccionDe(
    'Por antigüedad',
    [texto('tramo', 'Antigüedad'), entero('cantidad', 'Recibos'), dinero('total', 'Total')],
    (Object.keys(TEXTO_DE_TRAMO) as TramoDeAntiguedad[]).map((tramo) => ({
      celdas: { tramo: TEXTO_DE_TRAMO[tramo], ...tramos[tramo] },
    })),
  );

const deMasDeSieteDias = (recibos: EfectivoSinDepositar['recibos']): number =>
  recibos.filter((r) => r.dias > 7).reduce((suma, r) => suma + Math.round(Number(r.monto) * 100), 0) / 100;

/** Lo guardado que no es de ningún recibo pendiente, y lo que nunca se deposita. */
const delDineroGuardado = ({ ventasYOtros, sinSalirEn30Dias }: EfectivoSinDepositar) => [
  ...(ventasYOtros === undefined ? [] : [cifra('Ventas de contado y otros movimientos', ventasYOtros)]),
  ...(sinSalirEn30Dias === undefined ? [] : [cifra('No ha salido en 30 días', sinSalirEn30Dias)]),
];

export function vistaDePendientes(reporte: EfectivoSinDepositar): VistaDeReporte {
  const { hoy, recibos, total } = reporte;
  const filas = filasDe(recibos, (recibo) => ({ ...recibo, antiguedad: TEXTO_DE_TRAMO[recibo.tramo] }));
  return {
    titulo: 'Efectivo sin depositar',
    lineas: [lineaDelPeriodo(null, hoy)],
    parcial: false,
    avisos: [],
    sinDatos: {
      titulo: 'No hay efectivo por depositar',
      descripcion: 'Todo lo cobrado en efectivo sin caja ya se llevó al banco.',
    },
    totales: [
      cifra('Recibos sin depositar', total, true),
      ...delDineroGuardado(reporte),
      { etiqueta: 'Recibos', valor: String(recibos.length) },
      { etiqueta: 'Más de 7 días', valor: formatearMonto(deMasDeSieteDias(recibos)) },
    ],
    secciones: recibos.length ? [porTramo(reporte), seccionDe('Recibos', COLUMNAS, filas)] : [],
  };
}
