import type { ContraRealDto, FilaDelReporte, MontoDeUnAnio, RealSinRubro } from '../../dominio/contra-real/salida.js';
import { MOTIVOS, TITULOS_DE_SECCION, type CeldaDeContraReal } from './hoja-de-contra-real.js';

/** Una línea del reporte, sea un rubro, lo sin rubro o el costo de lo vendido. */
interface Linea {
  seccion: string;
  nombre: string;
  fila: FilaDelReporte | RealSinRubro;
}

function lineasDe({ secciones, costoDeLoVendido }: ContraRealDto): Linea[] {
  const lineas = secciones.flatMap(({ mide, rubros, sinRubro }) => {
    const seccion = TITULOS_DE_SECCION[mide];
    const resto = sinRubro ? [{ seccion, nombre: 'Sin rubro', fila: sinRubro }] : [];
    return [...rubros.map((fila) => ({ seccion, nombre: fila.nombre, fila })), ...resto];
  });
  if (!costoDeLoVendido) return lineas;
  return [...lineas, { seccion: 'Costo de lo vendido', nombre: 'Costo de lo vendido', fila: costoDeLoVendido }];
}

export const llevaPedido = (reporte: ContraRealDto): boolean =>
  lineasDe(reporte).some(({ fila }) => fila.pedido !== undefined);

const sumaDe = (montos: readonly MontoDeUnAnio[]) =>
  montos.length ? montos.reduce((suma, { monto }) => suma + Math.round(Number(monto) * 100), 0) / 100 : null;

const observacionDe = ({ fila }: Linea): string => {
  const motivo = 'motivoSinComparar' in fila && fila.motivoSinComparar ? MOTIVOS[fila.motivoSinComparar] : '';
  const aparte = [...fila.ajustes, ...fila.traidoAlIniciar].some((monto) => !monto.sumaEnElTotal);
  return [motivo, aparte ? 'Lo del año entero se muestra y no resta.' : ''].filter(Boolean).join(' ');
};

/** Grupo, original, vigente y disponible: solo un rubro los tiene. */
const delRubro = (fila: Linea['fila']): [string | null, string | null, string | null, string | null] =>
  'rubroId' in fila ? [fila.grupo, fila.original, fila.vigente, fila.disponible] : [null, null, null, null];

/** La celda de lo pedido, solo cuando el reporte la lleva. */
const celdaDePedido = (conPedido: boolean, pedido: string | undefined) => (conPedido ? [pedido ?? null] : []);

function filaResumen(linea: Linea, conPedido: boolean): CeldaDeContraReal[] {
  const { seccion, nombre, fila } = linea;
  const [grupo, original, vigente, disponible] = delRubro(fila);
  return [
    ...[seccion, nombre, grupo],
    ...[original, vigente, fila.real],
    ...[fila.facturadoSinContabilizar, ...celdaDePedido(conPedido, fila.pedido), disponible],
    ...[sumaDe(fila.ajustes), sumaDe(fila.traidoAlIniciar), observacionDe(linea)],
  ];
}

export function filasResumen(reporte: ContraRealDto): CeldaDeContraReal[][] {
  const siembras = reporte.siembras;
  const conPedido = llevaPedido(reporte);
  const aparte = siembras
    ? [
        ['Siembras (no resta)', 'Insumos', siembras.insumos],
        ['Siembras (no resta)', 'Mano de obra', siembras.manoDeObra],
        ['Siembras (no resta)', 'Otros', siembras.otros],
      ]
    : [];
  return [
    ...lineasDe(reporte).map((linea) => filaResumen(linea, conPedido)),
    ...aparte.map(([seccion, nombre, real]) => [seccion!, nombre!, null, null, null, real!]),
  ];
}

export function filasPorMes(reporte: ContraRealDto): CeldaDeContraReal[][] {
  const conPedido = llevaPedido(reporte);
  const lineas = lineasDe(reporte).flatMap(({ seccion, nombre, fila }) => [
    ...fila.porMes.map((mes) => [
      ...[seccion, nombre, mes.mes.slice(0, 7), mes.presupuesto, mes.real],
      ...celdaDePedido(conPedido, mes.pedido),
    ]),
    ...fila.ajustes.map(({ anio, monto }) => [seccion, nombre, `Ajustes de cierre ${anio}`, null, monto]),
    ...fila.traidoAlIniciar.map(({ anio, monto }) => [seccion, nombre, `Traído al iniciar ${anio}`, null, monto]),
  ]);
  const siembras = reporte.siembras?.porMes ?? [];
  return [
    ...lineas,
    ...siembras.map((mes) => ['Siembras (no resta)', 'Siembras', mes.mes.slice(0, 7), null, mes.monto]),
  ];
}
