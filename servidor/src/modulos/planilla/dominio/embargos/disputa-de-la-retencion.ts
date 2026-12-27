/**
 * Cuánto de cada línea retenida de una persona está en disputa al consultar o al pagar: la medida de hoy, los alimentos
 * posteriores, lo que detiene una orden de no pagar y nunca menos que el piso (`docs/modulos/diseno-planilla.md` §43.5 y
 * §43.16 B). No se guarda: aclarar el dato que frena lo suelta.
 */
import { medirAlPagar, type Forzada, type PedidoDeMedicion, type ReciboMedido } from '../calculo/disputa-al-pagar.js';
import { esAlimentosVigentes } from '../calculo/orden-de-embargos.js';
import type { OrdenParaMedir } from '../calculo/orden-para-medir.js';
import { esEmbargo } from '../datos-de-descuento.js';
import { causaDeFreno, type CausaDeFreno } from './alimentos-posteriores.js';
import { desdeLoReciente, devueltoPorLinea } from './reparto-de-lo-retenido.js';
import { detenidoPorLinea, sobreElTotalPorLinea } from './reparto-por-orden.js';
import type { LineaRetenida, MedidaDeLaLinea, MotivoDeAviso, RetencionesDeUnaPersona } from './retencion.js';

interface Reglas {
  /** `freno_por_alimentos_posteriores = 'siempre'`. */
  siempre: boolean;
}

/** Una línea antes de repartir los atrasos: con las cuotas delante y con los atrasos tomando hasta el límite. */
interface Parcial {
  linea: LineaRetenida;
  conCuotas: number;
  hastaElLimite: number;
  atrasos: number;
  avisos: MotivoDeAviso[];
  frenadaPorAlimentos?: MedidaDeLaLinea['frenadaPorAlimentos'];
}

const completa = (linea: LineaRetenida, avisos: MotivoDeAviso[] = []): Parcial => ({
  linea,
  conCuotas: linea.monto,
  hastaElLimite: linea.monto,
  atrasos: 0,
  avisos,
});

interface Posterior {
  descuentoId: string;
  causa: CausaDeFreno | null;
}

/**
 * Las órdenes que no corrieron en el recibo, aunque su inicio caiga dentro del período: el cálculo no las tuvo presentes.
 * Sin medición guardada no consta ninguna, y así se frena de más y nunca de menos.
 */
function queCorrieronEn(recibo: ReciboMedido | undefined): ReadonlySet<string> {
  return new Set(recibo?.datos.ordenes.flatMap(({ descuentoId, corrio }) => (corrio ? [descuentoId] : [])));
}

/** Los alimentos con prioridad que no corrieron en el recibo de la línea, con lo que cada uno frena. */
function posterioresDe(
  persona: RetencionesDeUnaPersona,
  { linea, ordenes, siempre }: { linea: LineaRetenida; ordenes: readonly OrdenParaMedir[]; siempre: boolean },
): Posterior[] {
  const corrieron = queCorrieronEn(persona.recibos.get(linea.reciboId));
  return ordenes
    .filter(({ descuento }) => descuento.id !== linea.descuentoId && !corrieron.has(descuento.id))
    .filter(({ descuento }) => esAlimentosVigentes(descuento) && descuento.clase === 'embargo_alimentos')
    .map(({ descuento }) => {
      const oficios = persona.ordenes.get(descuento.id)?.oficios ?? [];
      return { descuentoId: descuento.id, causa: causaDeFreno(oficios, linea.periodoHasta, { siempre }) };
    });
}

const forzadasDe = (posteriores: readonly Posterior[], conAtrasos: boolean): Forzada[] =>
  posteriores.flatMap(({ descuentoId, causa }) => {
    const alLimite = conAtrasos && causa !== null && causa.atrasos > 0;
    return causa !== null && (causa.cuota || alLimite) ? [{ descuentoId, alLimite }] : [];
  });

/** ¿Apareció después de calcular otra orden de alimentos, contra unos alimentos? Se paga con aviso (§43.5). */
function otrosAlimentos(recibo: ReciboMedido, linea: LineaRetenida, ordenes: readonly OrdenParaMedir[]): boolean {
  const antes = new Set(recibo.datos.ordenes.map(({ descuentoId }) => descuentoId));
  return (
    linea.clase === 'embargo_alimentos' &&
    ordenes.some(({ descuento }) => descuento.clase === 'embargo_alimentos' && !antes.has(descuento.id))
  );
}

function avisosDe(
  posteriores: readonly Posterior[],
  { sinMedir, otros }: { sinMedir: boolean; otros: boolean },
): MotivoDeAviso[] {
  const avisos: MotivoDeAviso[] = [];
  if (posteriores.some(({ causa }) => causa === null)) avisos.push('alimentos_posteriores');
  if (otros) avisos.push('otra_orden_de_alimentos');
  if (sinMedir) avisos.push('sin_medir');
  return avisos;
}

/** Lo que quedaría en disputa forzando órdenes; sin ninguna, lo de hoy. */
const conLasForzadas =
  (recibo: ReciboMedido, base: PedidoDeMedicion, hoy: number) =>
  (forzadas: Forzada[]): number =>
    forzadas.length === 0 ? hoy : medirAlPagar(recibo, { ...base, forzadas }).enDisputa;

/** Con varios alimentos que frenan, basta que a uno le falte aclararse para pedirlo antes que nada. */
function frenoDeAlimentos(posteriores: readonly Posterior[]): Pick<Parcial, 'frenadaPorAlimentos'> {
  const causas = posteriores.flatMap(({ causa }) => (causa === null ? [] : [causa]));
  if (causas.length === 0) return {};
  return { frenadaPorAlimentos: causas.some(({ porAclarar }) => porAclarar) ? 'por_aclarar' : 'lo_alcanzan' };
}

/** Lo que la orden de la línea ya había retenido en el mismo mes antes de ella: con ello rige su tope por mes. */
const delMesAntes = ({ lineas }: RetencionesDeUnaPersona, linea: LineaRetenida): number =>
  lineas
    .filter((otra) => otra.descuentoId === linea.descuentoId && otra.periodoHasta < linea.periodoHasta)
    .filter((otra) => otra.periodoHasta.slice(0, 7) === linea.periodoHasta.slice(0, 7))
    .reduce((suma, { monto }) => suma + monto, 0);

interface DatosDeLaLinea {
  linea: LineaRetenida;
  ordenes: readonly OrdenParaMedir[];
  posteriores: Posterior[];
  delMes: number;
}

function medirConDatos(recibo: ReciboMedido, { linea, ordenes, posteriores, delMes }: DatosDeLaLinea): Parcial {
  const { descuentoId, monto, aclarada: soloHoy, comoAlCalcular: propiaComoAlCalcular } = linea;
  const base: PedidoDeMedicion = { ordenes, descuentoId, monto, soloHoy, propiaComoAlCalcular, delMes };
  const deHoy = medirAlPagar(recibo, base);
  const conForzadas = conLasForzadas(recibo, base, deHoy.enDisputa);
  const conCuotas = Math.max(deHoy.enDisputa, conForzadas(forzadasDe(posteriores, false)));
  return {
    linea,
    conCuotas,
    hastaElLimite: Math.max(conCuotas, conForzadas(forzadasDe(posteriores, true))),
    atrasos: posteriores.reduce((suma, { causa }) => suma + (causa?.atrasos ?? 0), 0),
    avisos: avisosDe(posteriores, {
      sinMedir: deHoy.sinMedir !== null,
      otros: otrosAlimentos(recibo, linea, ordenes),
    }),
    ...frenoDeAlimentos(posteriores),
  };
}

function parcialDe(persona: RetencionesDeUnaPersona, linea: LineaRetenida, { siempre }: Reglas): Parcial {
  const ordenes = persona.paraMedir.get(linea.reciboId) ?? [];
  const propia = ordenes.find(({ descuento }) => descuento.id === linea.descuentoId)?.descuento;
  // Anulada con la confirmación de otra persona: ya no cuenta y lo que retuvo no se entrega al acreedor. Unos
  // alimentos posteriores todavía pueden alcanzarlo, así que tampoco se devuelve sin mirarlos.
  if (propia === undefined) {
    return { ...completa(linea), ...frenoDeAlimentos(posterioresDe(persona, { linea, ordenes, siempre })) };
  }
  const posteriores = esAlimentosVigentes(propia) ? [] : posterioresDe(persona, { linea, ordenes, siempre });
  const recibo = persona.recibos.get(linea.reciboId);
  const delMes = delMesAntes(persona, linea);
  if (recibo !== undefined) return medirConDatos(recibo, { linea, ordenes, posteriores, delMes });
  // Sin medición guardada no se sabe cuánto es la diferencia: unos alimentos que frenan, frenan la línea entera.
  const freno = frenoDeAlimentos(posteriores);
  const avisos = avisosDe(posteriores, { sinMedir: false, otros: false });
  return freno.frenadaPorAlimentos
    ? { ...completa(linea, avisos), ...freno }
    : { linea, conCuotas: 0, hastaElLimite: 0, atrasos: 0, avisos };
}

/** Lo que salió de lo frenado: lo pagado con liberación y, en un embargo, lo devuelto. */
const fueraDeLoLibre = ({ clase, pagadoLiberado, devuelto }: LineaRetenida): number =>
  pagadoLiberado + (esEmbargo(clase) ? devuelto : 0);

/** Lo que con las cuotas delante ya está en disputa, contando lo que salió de ella con una liberación. */
const conLoLiberado = ({ linea, conCuotas }: Parcial): number => Math.max(conCuotas, fueraDeLoLibre(linea));

/**
 * Los atrasos con cifra frenan en total, no en cada línea: se reparten desde el período más reciente y, de cada línea,
 * solo sobre lo que todavía no se pagó ni se devolvió.
 */
function atrasosPorLinea(
  parciales: readonly Parcial[],
  sinEntregar: (linea: LineaRetenida) => number,
): Map<string, number> {
  const porId = new Map(parciales.map((parcial) => [parcial.linea.lineaId, parcial]));
  const total = Math.max(0, ...parciales.map(({ atrasos }) => atrasos));
  return desdeLoReciente(
    parciales.map(({ linea }) => linea),
    total,
    (linea) => {
      const parcial = porId.get(linea.lineaId)!;
      const base = conLoLiberado(parcial);
      return Math.min(parcial.hastaElLimite - base, sinEntregar(linea) - (base - fueraDeLoLibre(linea)));
    },
  );
}

interface Repartos {
  atrasos: ReadonlyMap<string, number>;
  detenido: ReadonlyMap<string, number>;
}

/**
 * La disputa sin mirar el total ordenado. Incluye lo que ya salió con una liberación: lo libre se calcula restándola de
 * la línea entera, así que sin ello lo pagado con liberación dejaría como libre otro tanto que sigue frenado.
 */
function disputaPorLinea(linea: LineaRetenida, parcial: Parcial | undefined, { atrasos, detenido }: Repartos): number {
  if (parcial === undefined) return fueraDeLoLibre(linea);
  const id = linea.lineaId;
  const medido = conLoLiberado(parcial) + (atrasos.get(id) ?? 0);
  const porNoPagar = fueraDeLoLibre(linea) + (detenido.get(id) ?? 0);
  return Math.min(linea.monto, Math.max(linea.piso, medido, porNoPagar));
}

/** En un embargo lo dicen las líneas de cada devolución; en lo demás se reparte lo reintegrado. */
function devueltosDe({ lineas, devuelto }: RetencionesDeUnaPersona): Map<string, number> {
  const otras = lineas.filter(({ clase }) => !esEmbargo(clase));
  const delEmbargo = lineas.filter(({ clase }) => esEmbargo(clase));
  return new Map([
    ...devueltoPorLinea(otras, devuelto),
    ...delEmbargo.map(({ lineaId, devuelto: suyo }) => [lineaId, suyo] as const),
  ]);
}

/** Lo devuelto a cada línea, lo medido de cada embargo sin entregar y lo que se reparte entre ellos. */
function repartir(persona: RetencionesDeUnaPersona, reglas: Reglas) {
  const devueltos = devueltosDe(persona);
  const sinEntregar = (linea: LineaRetenida) =>
    Math.max(0, linea.monto - (devueltos.get(linea.lineaId) ?? 0) - linea.pagadoLibre - linea.pagadoLiberado);
  const parciales = persona.lineas
    .filter((linea) => esEmbargo(linea.clase) && sinEntregar(linea) > 0)
    .map((linea) => parcialDe(persona, linea, reglas));
  const repartos: Repartos = {
    atrasos: atrasosPorLinea(parciales, sinEntregar),
    detenido: detenidoPorLinea(persona, sinEntregar),
  };
  const porId = new Map(parciales.map((parcial) => [parcial.linea.lineaId, parcial]));
  const disputa = (linea: LineaRetenida) => disputaPorLinea(linea, porId.get(linea.lineaId), repartos);
  const frenado = (linea: LineaRetenida) => Math.max(0, disputa(linea) - fueraDeLoLibre(linea));
  const sobreElTotal = sobreElTotalPorLinea(persona, { sinEntregar, frenado });
  const enDisputa = (linea: LineaRetenida) =>
    Math.min(linea.monto, disputa(linea) + (porId.has(linea.lineaId) ? (sobreElTotal.get(linea.lineaId) ?? 0) : 0));
  return { devueltos, porId, atrasos: repartos.atrasos, enDisputa };
}

/** Lo que de cada línea sin entregar toman los atrasos de los alimentos posteriores, encima de sus cuotas. */
export const atrasosQueFrenan = (persona: RetencionesDeUnaPersona, reglas: Reglas): ReadonlyMap<string, number> =>
  repartir(persona, reglas).atrasos;

/** Lo medido de cada línea de la persona; lo que no es embargo no tiene disputa. */
export function medirRetenciones(persona: RetencionesDeUnaPersona, reglas: Reglas): Map<string, MedidaDeLaLinea> {
  const { devueltos, porId, enDisputa } = repartir(persona, reglas);
  return new Map(
    persona.lineas.map((linea) => {
      const parcial = porId.get(linea.lineaId);
      const medida = { devuelto: devueltos.get(linea.lineaId) ?? 0, avisos: parcial?.avisos ?? [] };
      const freno = parcial?.frenadaPorAlimentos && { frenadaPorAlimentos: parcial.frenadaPorAlimentos };
      return [linea.lineaId, { ...medida, ...freno, enDisputa: enDisputa(linea) }];
    }),
  );
}
