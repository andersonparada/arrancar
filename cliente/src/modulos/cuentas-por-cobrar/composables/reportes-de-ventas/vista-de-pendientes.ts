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

/** Los recibos por antigüedad y, junto a cada tramo, lo estimado de las ventas de contado y otros movimientos. */
function porTramo({ porTramo: tramos, ventasYOtrosPorTramo: estimado, ventasYOtrosSinTramo }: EfectivoSinDepositar) {
  const filas = (Object.keys(TEXTO_DE_TRAMO) as TramoDeAntiguedad[]).map((tramo) => ({
    celdas: { tramo: TEXTO_DE_TRAMO[tramo], ...tramos[tramo], ...(estimado && { ventas: estimado[tramo] }) },
  }));
  const sinTramo = Number(ventasYOtrosSinTramo ?? 0)
    ? [{ celdas: { tramo: 'Sin antigüedad', cantidad: 0, total: '0.00', ventas: ventasYOtrosSinTramo! } }]
    : [];
  const columnas = [
    texto('tramo', 'Antigüedad'),
    entero('cantidad', 'Recibos'),
    dinero('total', 'Total de recibos'),
    ...(estimado ? [dinero('ventas', 'Ventas de contado y otros (estimado)')] : []),
  ];
  return seccionDe('Por antigüedad', columnas, [...filas, ...sinTramo]);
}

const deMasDeSieteDias = (recibos: EfectivoSinDepositar['recibos']): number =>
  recibos.filter((r) => r.dias > 7).reduce((suma, r) => suma + Math.round(Number(r.monto) * 100), 0) / 100;

/** Lo guardado que no es de ningún recibo pendiente, y lo que nunca se deposita. */
const delDineroGuardado = ({ ventasYOtros, sinSalirEn30Dias }: EfectivoSinDepositar) => [
  ...(ventasYOtros === undefined ? [] : [cifra('Ventas de contado y otros movimientos', ventasYOtros)]),
  ...(sinSalirEn30Dias === undefined ? [] : [cifra('No ha salido en 30 días', sinSalirEn30Dias)]),
];

/** Que no queden recibos no dice que no haya dinero: las ventas de contado sin caja se depositan sin recibo. */
function sinRecibosPendientes(ventasYOtros: string | undefined) {
  if (Number(ventasYOtros ?? 0) < 0) {
    return {
      titulo: 'No hay recibos por depositar',
      descripcion: `Pero «Ventas de contado y otros movimientos» está en negativo (${formatearMonto(ventasYOtros)}): revise los depósitos y movimientos registrados.`,
    };
  }
  if (Number(ventasYOtros) > 0) {
    return {
      titulo: 'No hay recibos por depositar',
      descripcion: `Pero quedan ${formatearMonto(ventasYOtros)} de ventas de contado y otros movimientos que todavía no se han llevado al banco.`,
    };
  }
  return {
    titulo: 'No hay efectivo por depositar',
    descripcion: 'Todo lo cobrado en efectivo sin caja ya se llevó al banco.',
  };
}

export function vistaDePendientes(reporte: EfectivoSinDepositar): VistaDeReporte {
  const { hoy, recibos, total } = reporte;
  const filas = filasDe(recibos, (recibo) => ({ ...recibo, antiguedad: TEXTO_DE_TRAMO[recibo.tramo] }));
  const sinDatos = sinRecibosPendientes(reporte.ventasYOtros);
  const soloVentas = reporte.ventasYOtrosPorTramo !== undefined && Number(reporte.ventasYOtros) !== 0;
  return {
    titulo: 'Efectivo sin depositar',
    lineas: [lineaDelPeriodo(null, hoy)],
    parcial: false,
    // Sin recibos pero con dinero guardado, la tabla por antigüedad se muestra y lo que decía el vacío pasa a aviso.
    avisos: !recibos.length && soloVentas ? [sinDatos.descripcion] : [],
    sinDatos,
    totales: [
      cifra('Recibos sin depositar', total, true),
      ...delDineroGuardado(reporte),
      { etiqueta: 'Recibos', valor: String(recibos.length) },
      { etiqueta: 'Más de 7 días', valor: formatearMonto(deMasDeSieteDias(recibos)) },
    ],
    secciones: [
      ...(recibos.length || soloVentas ? [porTramo(reporte)] : []),
      ...(recibos.length ? [seccionDe('Recibos', COLUMNAS, filas)] : []),
    ],
  };
}
