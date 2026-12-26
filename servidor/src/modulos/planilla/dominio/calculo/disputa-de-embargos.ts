import { alimentosSinPedir, presenciasDeAlimentos } from './alimentos-en-el-recibo.js';
import type { MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { embargosQueCorren } from './descuentos-programados.js';
import { datosDeLaMedicion, loQuePide, type Medicion } from './datos-de-la-medicion.js';
import { formasDe, supuestosPosibles, type Supuesto } from './dudas-de-la-orden.js';
import { retenerEnOrden } from './embargos.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { esAlimentosVigentes, fechaDeLaOrden, porOrdenDeEmbargo } from './orden-de-embargos.js';
import { reemplazadasEn, sonDelMismoEmbargo, type MotivoSinMedir, type OrdenParaMedir } from './orden-para-medir.js';
import type { LineaCalculada } from './salida.js';
import { esEmbargo } from '../datos-de-descuento.js';

const sinDudas = (descuento: DescuentoDeCalculo): OrdenParaMedir => ({
  descuento,
  pediria: null,
  sinLugar: false,
  otrasFechas: [],
  sinEfectoDesde: null,
  antecesoras: [],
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

/** El lugar de cada forma de una orden entre todas, en el orden de los embargos: se ordenan una vez, no por supuesto. */
function lugaresDe(supuestos: readonly Supuesto[]): ReadonlyMap<DescuentoDeCalculo, number> {
  const formas = new Set(supuestos.flatMap((supuesto) => [...supuesto.values()]));
  return new Map([...formas].sort(porOrdenDeEmbargo).map((forma, lugar) => [forma, lugar]));
}

/** Las que van delante, cada una como la pone el supuesto, en el orden de los embargos. */
function lasDeDelante(medicion: Medicion, medida: OrdenParaMedir, supuesto: Supuesto): DescuentoDeCalculo[] {
  const propia = { orden: medida, forma: supuesto.get(medida.descuento.id)! };
  return medicion.ordenes
    .filter((orden) => orden.descuento.id !== medida.descuento.id && !medicion.reemplazadas.has(orden.descuento.id))
    .filter((orden) => !sonDelMismoEmbargo(orden, medida))
    .flatMap((orden) => {
      const forma = supuesto.get(orden.descuento.id)!;
      const delante = loQuePide(medicion, forma) > 0 && podriaIrDelante({ orden, forma }, propia);
      return delante ? [forma] : [];
    })
    .sort((a, b) => medicion.lugares.get(a)! - medicion.lugares.get(b)!);
}

/** Lo que la orden retendría bajo un supuesto, sin mirar lo ajustado a mano. */
function retendria(medicion: Medicion, medida: OrdenParaMedir, supuesto: Supuesto): number {
  const { contexto, margen } = medicion;
  const propia = supuesto.get(medida.descuento.id)!;
  if (loQuePide(medicion, propia) === 0) return 0;
  const delante = lasDeDelante(medicion, medida, supuesto);
  const todas = [...delante, { ...propia, conceptoId: medida.descuento.conceptoId }];
  const listas = {
    alimentos: todas.filter(esAlimentosVigentes),
    comunes: todas.filter((orden) => !esAlimentosVigentes(orden)),
    margen,
  };
  const montos = presenciasDeAlimentos(medicion, supuesto).map((alimentosEnElRecibo) => {
    const { retenido } = retenerEnOrden(contexto, { ...listas, alimentosEnElRecibo });
    return retenido.lineas.find((linea) => linea.descuentoProgramadoId === propia.id)?.monto ?? 0;
  });
  return Math.min(...montos);
}

/**
 * Lo que la orden retendría seguro: lo menos entre todos los supuestos. Sin supuestos, porque son demasiados para
 * medirlos, no hay nada seguro y todo queda en disputa.
 */
function seguroDe(medicion: Medicion, medida: OrdenParaMedir, supuestos: readonly Supuesto[] | null): number {
  const { hasta } = medicion.contexto.entrada.periodo;
  if (medida.sinEfectoDesde !== null && hasta >= medida.sinEfectoDesde) return 0;
  if (supuestos === null) return 0;
  let seguro = Number.POSITIVE_INFINITY;
  for (const supuesto of supuestos) {
    seguro = Math.min(seguro, retendria(medicion, medida, supuesto));
    if (seguro === 0) break;
  }
  return seguro;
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
 * Las órdenes que piden algo en este recibo, hoy o si se autoriza lo pendiente: solo ellas se miden y cuentan para los
 * topes. De las demás que corren se conserva si son de alimentos.
 */
const lasQuePiden = (medicion: Medicion): OrdenParaMedir[] =>
  medicion.ordenes.filter((orden) => formasDe(orden).some((forma) => loQuePide(medicion, forma) > 0));

/** Cuánto de una línea está en disputa; lo que no retiene nada no tiene disputa y no se mide. */
function medidorDe(medicion: Medicion) {
  const piden = lasQuePiden(medicion);
  const resultado = supuestosPosibles(piden);
  const sinMedir = typeof resultado === 'string' ? resultado : null;
  const supuestos = typeof resultado === 'string' ? null : resultado;
  const medibles = new Set(piden);
  const calladas = medicion.ordenes.filter((orden) => !medibles.has(orden) && medicion.corren.has(orden.descuento.id));
  const sinPedir = alimentosSinPedir(calladas);
  const medida = { ...medicion, ordenes: piden, lugares: lugaresDe(supuestos ?? []), sinPedir };
  const enDisputa = (orden: OrdenParaMedir, monto: number): number => {
    if (monto === 0) return 0;
    // La que no pide nada no tiene nada seguro: lo que retenga (fijado a mano) queda en disputa.
    if (!medibles.has(orden)) return monto;
    return Math.max(0, monto - seguroDe(medida, orden, supuestos));
  };
  return { sinMedir, enDisputa };
}

/** La medición antes de saber qué pide cada orden. */
function medicionDe(
  contexto: ContextoDeEmbargos,
  { margen, ordenes, corren }: Pick<Medicion, 'margen' | 'ordenes' | 'corren'>,
): Medicion {
  const reemplazadas = reemplazadasEn(ordenes, contexto.entrada.periodo.hasta);
  const vacia = { pedidos: new Map(), lugares: new Map(), sinPedir: 'no' as const };
  return { contexto, margen, ordenes, corren, reemplazadas, ...vacia };
}

/** Las órdenes que el cálculo tuvo presentes: las que corren y las que tienen línea, también la fijada a mano. */
const presentesEn = (contexto: ContextoDeEmbargos, lineas: readonly LineaCalculada[]): ReadonlySet<string> =>
  new Set([
    ...embargosQueCorren(contexto).map(({ id }) => id),
    ...lineas.flatMap(({ descuentoProgramadoId }) => descuentoProgramadoId ?? []),
  ]);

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
  const corren = presentesEn(contexto, lineas);
  const medicion = medicionDe(contexto, { margen, ordenes, corren });
  const { sinMedir, enDisputa } = medidorDe(medicion);
  const datos = datosDeLaMedicion(medicion, sinMedir);
  const porId = new Map(ordenes.map((orden) => [orden.descuento.id, orden]));
  return lineas.map((linea) => {
    const orden = porId.get(linea.descuentoProgramadoId ?? '');
    if (orden === undefined || linea.tipo !== 'descuento') return linea;
    return { ...linea, medicionDeEmbargo: { enDisputa: enDisputa(orden, linea.monto), datos } };
  });
}

/** Con qué se mide una orden fuera del cálculo de su recibo: al pagar. */
export interface OrdenesAMedir {
  margen: MargenDelRecibo;
  ordenes: readonly OrdenParaMedir[];
  corren: ReadonlySet<string>;
  id: string;
  monto: number;
}

/** Cuánto de lo retenido por una orden está en disputa entre esas órdenes, con los mismos topes que al calcular. */
export function disputaDeLaOrden(
  contexto: ContextoDeEmbargos,
  { margen, ordenes, corren, id, monto }: OrdenesAMedir,
): { enDisputa: number; sinMedir: MotivoSinMedir | null } {
  const { sinMedir, enDisputa } = medidorDe(medicionDe(contexto, { margen, ordenes, corren }));
  const orden = ordenes.find(({ descuento }) => descuento.id === id);
  return { enDisputa: orden === undefined ? monto : enDisputa(orden, monto), sinMedir };
}
