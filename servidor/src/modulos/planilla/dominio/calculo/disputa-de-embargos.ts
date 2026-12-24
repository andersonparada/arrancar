import type { MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { datosDeLaMedicion, loQuePide, type Medicion } from './datos-de-la-medicion.js';
import { retenerEnOrden } from './embargos.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { esAlimentosVigentes, fechaDeLaOrden, porOrdenDeEmbargo } from './orden-de-embargos.js';
import type { OrdenParaMedir } from './orden-para-medir.js';
import type { LineaCalculada } from './salida.js';
import { esEmbargo } from '../datos-de-descuento.js';

const sinDudas = (descuento: DescuentoDeCalculo): OrdenParaMedir => ({
  descuento,
  pediria: null,
  sinLugar: false,
  conOtraFecha: null,
  sinEfectoDesde: null,
});

/** Las órdenes que cuentan: las leídas, con el descuento tal como se calculó si es uno de los del recibo. */
export function ordenesDe({ entrada }: ContextoDeEmbargos): OrdenParaMedir[] {
  const delRecibo = new Map(entrada.descuentos.filter(({ clase }) => esEmbargo(clase)).map((d) => [d.id, d]));
  const leidas = (entrada.ordenesDeEmbargo ?? []).map((orden) => ({
    ...orden,
    descuento: delRecibo.get(orden.descuento.id) ?? orden.descuento,
  }));
  const yaLeidas = new Set(leidas.map(({ descuento }) => descuento.id));
  return [...leidas, ...[...delRecibo.values()].filter(({ id }) => !yaLeidas.has(id)).map(sinDudas)];
}

/** Entre lo que pide hoy y lo que pediría, lo que más estorba a las demás o lo menos que le toca a ella misma. */
function versionDe(medicion: Medicion, orden: OrdenParaMedir, mayor: boolean): DescuentoDeCalculo {
  const { descuento, pediria } = orden;
  if (pediria === null) return descuento;
  const cambia = loQuePide(medicion, pediria) > loQuePide(medicion, descuento);
  return cambia === mayor ? pediria : descuento;
}

/** Las clases en que la orden puede estar: `true`, alimentos con prioridad. */
function clasesDe({ descuento, conOtraFecha }: OrdenParaMedir): boolean[] {
  const hoy = esAlimentosVigentes(descuento);
  const otra = conOtraFecha === null ? hoy : esAlimentosVigentes(conOtraFecha);
  return otra === hoy ? [hoy] : [true, false];
}

/** La orden puesta en una clase: con o sin atrasos viejos, que es lo que la decide. */
const enLaClase = (descuento: DescuentoDeCalculo, alimentos: boolean): DescuentoDeCalculo =>
  esAlimentosVigentes(descuento) === alimentos
    ? descuento
    : { ...descuento, alimentosAtrasadosDesde: alimentos ? null : '0001-01-01' };

/** La orden que se mide, la clase en que se supone y la de las que no la tienen clara. */
interface Supuesto {
  medida: OrdenParaMedir;
  alimentos: boolean;
  dudosasEnAlimentos: boolean;
}

/** ¿`otra` va, o podría ir, delante de la orden que se mide? */
function podriaIrDelante(
  otra: { orden: OrdenParaMedir; version: DescuentoDeCalculo; alimentos: boolean },
  { medida, alimentos }: Supuesto,
): boolean {
  if (otra.alimentos !== alimentos) return otra.alimentos;
  if (otra.orden.sinLugar || medida.sinLugar) return true;
  return fechaDeLaOrden(otra.version) <= fechaDeLaOrden(medida.descuento);
}

/** Las que van delante, cada una con lo más que pide y en la clase del supuesto, en el orden de los embargos. */
function lasDeDelante(medicion: Medicion, supuesto: Supuesto): DescuentoDeCalculo[] {
  const { medida, dudosasEnAlimentos } = supuesto;
  return medicion.ordenes
    .filter((orden) => orden.descuento.id !== medida.descuento.id)
    .flatMap((orden) => {
      const version = versionDe(medicion, orden, true);
      const clases = clasesDe(orden);
      const alimentos = clases.length > 1 ? dudosasEnAlimentos : clases[0]!;
      const delante = loQuePide(medicion, version) > 0 && podriaIrDelante({ orden, version, alimentos }, supuesto);
      return delante ? [enLaClase(version, alimentos)] : [];
    })
    .sort(porOrdenDeEmbargo);
}

/** Lo que la orden retendría bajo un supuesto, sin mirar lo ajustado a mano. */
function retendria(medicion: Medicion, supuesto: Supuesto): number {
  const { contexto, margen } = medicion;
  const { medida, alimentos } = supuesto;
  const propia = enLaClase(versionDe(medicion, medida, false), alimentos);
  if (loQuePide(medicion, propia) === 0) return 0;
  const delante = lasDeDelante(medicion, supuesto);
  const todas = [...delante, { ...propia, conceptoId: medida.descuento.conceptoId }];
  const { retenido } = retenerEnOrden(contexto, {
    alimentos: todas.filter(esAlimentosVigentes),
    comunes: todas.filter((orden) => !esAlimentosVigentes(orden)),
    margen,
  });
  return retenido.lineas.find((linea) => linea.descuentoProgramadoId === propia.id)?.monto ?? 0;
}

/** Lo que la orden retendría seguro: lo menos entre todos los lugares que le pueden tocar. */
export function seguroDe(medicion: Medicion, medida: OrdenParaMedir): number {
  const { hasta } = medicion.contexto.entrada.periodo;
  if (medida.sinEfectoDesde !== null && hasta >= medida.sinEfectoDesde) return 0;
  const supuestos = clasesDe(medida).flatMap((alimentos) =>
    [true, false].map((dudosasEnAlimentos) => ({ medida, alimentos, dudosasEnAlimentos })),
  );
  return Math.min(...supuestos.map((supuesto) => retendria(medicion, supuesto)));
}

/** El concepto de cada orden puede no estar en el catálogo del recibo: la medición no lo usa. */
function conConceptoConocido(contexto: ContextoDeEmbargos, ordenes: OrdenParaMedir[]): OrdenParaMedir[] {
  const conocido = ordenes.find(({ descuento }) => contexto.conceptoPorId.has(descuento.conceptoId));
  const conceptoId = conocido?.descuento.conceptoId;
  if (conceptoId === undefined) return ordenes;
  const poner = (d: DescuentoDeCalculo | null) =>
    d === null || contexto.conceptoPorId.has(d.conceptoId) ? d : { ...d, conceptoId };
  return ordenes.map((orden) => ({
    ...orden,
    descuento: poner(orden.descuento)!,
    pediria: poner(orden.pediria),
    conOtraFecha: poner(orden.conOtraFecha),
  }));
}

/**
 * Las líneas con lo que está en disputa en cada embargo: lo retenido (también lo ajustado a mano) menos lo que la orden
 * retendría con todas las que van o podrían ir delante. No cambia lo retenido.
 */
export function conLaDisputaMedida(
  contexto: ContextoDeEmbargos,
  { margen, lineas }: { margen: MargenDelRecibo; lineas: LineaCalculada[] },
): LineaCalculada[] {
  const ordenes = conConceptoConocido(contexto, ordenesDe(contexto));
  if (ordenes.length === 0) return lineas;
  const medicion: Medicion = { contexto, margen, ordenes };
  const datos = datosDeLaMedicion(medicion);
  return lineas.map((linea) => {
    const orden = ordenes.find(({ descuento }) => descuento.id === linea.descuentoProgramadoId);
    if (orden === undefined || linea.tipo !== 'descuento') return linea;
    const enDisputa = Math.max(0, linea.monto - seguroDe(medicion, orden));
    return { ...linea, medicionDeEmbargo: { enDisputa, datos } };
  });
}
