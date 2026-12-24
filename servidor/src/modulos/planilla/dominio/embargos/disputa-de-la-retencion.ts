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

function medirConDatos(
  recibo: ReciboMedido,
  {
    linea,
    ordenes,
    posteriores,
  }: { linea: LineaRetenida; ordenes: readonly OrdenParaMedir[]; posteriores: Posterior[] },
): Parcial {
  const { descuentoId, monto, aclarada: soloHoy } = linea;
  const base: PedidoDeMedicion = { ordenes, descuentoId, monto, soloHoy };
  const deHoy = medirAlPagar(recibo, base);
  const conForzadas = (forzadas: Forzada[]) =>
    forzadas.length === 0 ? deHoy.enDisputa : medirAlPagar(recibo, { ...base, forzadas }).enDisputa;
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
  };
}

function parcialDe(persona: RetencionesDeUnaPersona, linea: LineaRetenida, { siempre }: Reglas): Parcial {
  const ordenes = persona.paraMedir.get(linea.reciboId) ?? [];
  const propia = ordenes.find(({ descuento }) => descuento.id === linea.descuentoId)?.descuento;
  // Anulada con la confirmación de otra persona: ya no cuenta y lo que retuvo no se entrega.
  if (propia === undefined) return completa(linea);
  const posteriores = esAlimentosVigentes(propia) ? [] : posterioresDe(persona, { linea, ordenes, siempre });
  const recibo = persona.recibos.get(linea.reciboId);
  if (recibo !== undefined) return medirConDatos(recibo, { linea, ordenes, posteriores });
  // Sin medición guardada no se sabe cuánto es la diferencia: unos alimentos que frenan, frenan la línea entera.
  const frena = posteriores.some(({ causa }) => causa !== null);
  const avisos = avisosDe(posteriores, { sinMedir: false, otros: false });
  return frena ? completa(linea, avisos) : { linea, conCuotas: 0, hastaElLimite: 0, atrasos: 0, avisos };
}

/**
 * Los atrasos con cifra frenan en total, no en cada línea: se reparten desde el período más reciente y, de cada línea,
 * solo sobre lo que todavía no se pagó ni se devolvió.
 */
function atrasosPorLinea(
  parciales: readonly Parcial[],
  pendiente: (linea: LineaRetenida) => number,
): Map<string, number> {
  const porId = new Map(parciales.map((parcial) => [parcial.linea.lineaId, parcial]));
  const total = Math.max(0, ...parciales.map(({ atrasos }) => atrasos));
  return desdeLoReciente(
    parciales.map(({ linea }) => linea),
    total,
    (linea) => {
      const { hastaElLimite, conCuotas } = porId.get(linea.lineaId)!;
      return Math.min(hastaElLimite - conCuotas, Math.max(0, pendiente(linea) - conCuotas));
    },
  );
}

function detenidoPorLinea(
  persona: RetencionesDeUnaPersona,
  pendiente: (linea: LineaRetenida) => number,
): Map<string, number> {
  const resultado = new Map<string, number>();
  for (const orden of persona.ordenes.values()) {
    const suyas = persona.lineas.filter(({ descuentoId }) => descuentoId === orden.descuentoId);
    const total = orden.detieneTodo ? Number.POSITIVE_INFINITY : orden.detenido;
    for (const [lineaId, monto] of desdeLoReciente(suyas, total, pendiente)) resultado.set(lineaId, monto);
  }
  return resultado;
}

/** Lo medido de cada línea de la persona; lo que no es embargo no tiene disputa. */
export function medirRetenciones(persona: RetencionesDeUnaPersona, reglas: Reglas): Map<string, MedidaDeLaLinea> {
  const devueltos = devueltoPorLinea(persona.lineas, persona.devuelto);
  const pendiente = (linea: LineaRetenida) =>
    Math.max(0, linea.monto - (devueltos.get(linea.lineaId) ?? 0) - linea.pagadoLibre - linea.pagadoLiberado);
  const parciales = persona.lineas
    .filter((linea) => esEmbargo(linea.clase) && pendiente(linea) > 0)
    .map((linea) => parcialDe(persona, linea, reglas));
  const atrasos = atrasosPorLinea(parciales, pendiente);
  const detenido = detenidoPorLinea(persona, pendiente);
  const porId = new Map(parciales.map((parcial) => [parcial.linea.lineaId, parcial]));
  return new Map(
    persona.lineas.map((linea) => {
      const parcial = porId.get(linea.lineaId);
      const id = linea.lineaId;
      const medido = parcial ? parcial.conCuotas + (atrasos.get(id) ?? 0) : 0;
      const enDisputa = parcial ? Math.max(linea.piso, medido, detenido.get(id) ?? 0) : 0;
      const medida = { devuelto: devueltos.get(id) ?? 0, avisos: parcial?.avisos ?? [] };
      return [id, { ...medida, enDisputa: Math.min(linea.monto, enDisputa) }];
    }),
  );
}
