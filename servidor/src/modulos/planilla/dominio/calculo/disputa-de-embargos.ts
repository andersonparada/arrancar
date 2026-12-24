import type { MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { datosDeLaMedicion, loQuePide, type Medicion } from './datos-de-la-medicion.js';
import { supuestosPosibles, type Supuesto } from './dudas-de-la-orden.js';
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
  otrasFechas: [],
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

/** ¿`otra` va, o podría ir, delante de la orden que se mide? Cada una con la forma que le da el supuesto. */
function podriaIrDelante(
  otra: { orden: OrdenParaMedir; forma: DescuentoDeCalculo },
  propia: { orden: OrdenParaMedir; forma: DescuentoDeCalculo },
): boolean {
  const alimentos = esAlimentosVigentes(otra.forma);
  if (alimentos !== esAlimentosVigentes(propia.forma)) return alimentos;
  if (otra.orden.sinLugar || propia.orden.sinLugar) return true;
  return fechaDeLaOrden(otra.forma) <= fechaDeLaOrden(propia.forma);
}

/** Las que van delante, cada una como la pone el supuesto, en el orden de los embargos. */
function lasDeDelante(medicion: Medicion, medida: OrdenParaMedir, supuesto: Supuesto): DescuentoDeCalculo[] {
  const propia = { orden: medida, forma: supuesto.get(medida.descuento.id)! };
  return medicion.ordenes
    .filter((orden) => orden.descuento.id !== medida.descuento.id)
    .flatMap((orden) => {
      const forma = supuesto.get(orden.descuento.id)!;
      const delante = loQuePide(medicion, forma) > 0 && podriaIrDelante({ orden, forma }, propia);
      return delante ? [forma] : [];
    })
    .sort(porOrdenDeEmbargo);
}

/** Lo que la orden retendría bajo un supuesto, sin mirar lo ajustado a mano. */
function retendria(medicion: Medicion, medida: OrdenParaMedir, supuesto: Supuesto): number {
  const { contexto, margen } = medicion;
  const propia = supuesto.get(medida.descuento.id)!;
  if (loQuePide(medicion, propia) === 0) return 0;
  const delante = lasDeDelante(medicion, medida, supuesto);
  const todas = [...delante, { ...propia, conceptoId: medida.descuento.conceptoId }];
  const { retenido } = retenerEnOrden(contexto, {
    alimentos: todas.filter(esAlimentosVigentes),
    comunes: todas.filter((orden) => !esAlimentosVigentes(orden)),
    margen,
  });
  return retenido.lineas.find((linea) => linea.descuentoProgramadoId === propia.id)?.monto ?? 0;
}

/**
 * Lo que la orden retendría seguro: lo menos entre todos los supuestos. Sin supuestos, porque son demasiados para
 * medirlos, no hay nada seguro y todo queda en disputa.
 */
function seguroDe(medicion: Medicion, medida: OrdenParaMedir, supuestos: readonly Supuesto[] | null): number {
  const { hasta } = medicion.contexto.entrada.periodo;
  if (medida.sinEfectoDesde !== null && hasta >= medida.sinEfectoDesde) return 0;
  if (supuestos === null) return 0;
  return Math.min(...supuestos.map((supuesto) => retendria(medicion, medida, supuesto)));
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
  const supuestos = supuestosPosibles(ordenes);
  return lineas.map((linea) => {
    const orden = ordenes.find(({ descuento }) => descuento.id === linea.descuentoProgramadoId);
    if (orden === undefined || linea.tipo !== 'descuento') return linea;
    const enDisputa = Math.max(0, linea.monto - seguroDe(medicion, orden, supuestos));
    return { ...linea, medicionDeEmbargo: { enDisputa, datos } };
  });
}
