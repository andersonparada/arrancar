/**
 * De qué lotes sale lo que se vende o se entrega, sin Vue: se propone primero lo que vence antes (un vencido nunca), la
 * persona lo puede cambiar o decir que el lote no está en la lista. El servidor no reparte: recibe lo que aquí quede.
 */
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { LoteDelMostrador } from '../servicios/mostrador.api';
import { estaVencido, lotesVigentes, SOLO_QUEDA_VENCIDO } from './lotes-vencidos';
import { comoTexto, enDiezmilesimas, tomasDe, type Reparto } from './por-descargar/reparto-de-lotes';

/** `propuesto` se recalcula; `de_uno` sigue la cantidad; `repartido` es lo escrito; `fuera`, el lote no está. */
export type ModoDeLotes = 'propuesto' | 'de_uno' | 'repartido' | 'fuera';

export interface EleccionDeLotes {
  productoId: string;
  modo: ModoDeLotes;
  reparto: Reparto;
  /** El lote se elegirá al descargar: lo marcó la persona o no hay ninguno con existencia. */
  fueraDeLista: boolean;
}

export type CambioDeLotes =
  | { tipo: 'de_uno'; loteId: string }
  | { tipo: 'escribir'; loteId: string; texto: string }
  | { tipo: 'proponer' }
  | { tipo: 'fuera'; marcada: boolean };

/** Lo de una línea (o de un componente de su combo) que sale de un artículo con lotes. */
export interface ParteConLote {
  productoId: string;
  nombre: string;
  unidad: string;
  /** En diezmilésimas; cero si la cantidad todavía no se entiende. */
  cantidad: number;
  lotes: LoteDelMostrador[];
}

export interface ReglasDeLotes {
  hoy: string;
  /** La empresa deja sacar un vencido con la autorización de otra persona. */
  autoriza: boolean;
  sinExistencia: 'bloquear' | 'descarga_pendiente';
}

export const reglasDe = (datos: {
  hoy: string;
  loteVencido?: 'bloquear' | 'autorizar' | undefined;
  sinExistencia: ReglasDeLotes['sinExistencia'];
}): ReglasDeLotes => ({
  hoy: datos.hoy,
  autoriza: datos.loteVencido === 'autorizar',
  sinExistencia: datos.sinExistencia,
});

const soloVencidos = ({ lotes }: ParteConLote, hoy: string): boolean =>
  lotes.length > 0 && lotesVigentes(lotes, hoy).length === 0;

/** Con solo vencidos no se ofrece: serviría para vender uno sin autorización. */
export const permiteFueraDeLista = (parte: ParteConLote, reglas: ReglasDeLotes): boolean =>
  reglas.sinExistencia === 'descarga_pendiente' && !soloVencidos(parte, reglas.hoy);

const disponibleDe = (lote: LoteDelMostrador): number => enDiezmilesimas(lote.disponible) ?? 0;

function dejarEnElUltimo(
  tomas: Map<string, number>,
  { falta, sinTomas }: { falta: number; sinTomas: string | undefined },
): void {
  const ultimo = [...tomas.keys()].at(-1) ?? sinTomas;
  if (falta > 0 && ultimo) tomas.set(ultimo, (tomas.get(ultimo) ?? 0) + falta);
}

/** Llena en el orden en que vencen; lo que no alcance queda en el último, que es el que se avisa. */
function proponer(parte: ParteConLote, { hoy }: ReglasDeLotes, usado: ReadonlyMap<string, number>): Reparto {
  const vigentes = lotesVigentes(parte.lotes, hoy);
  const tomas = new Map<string, number>();
  let falta = parte.cantidad;
  for (const lote of vigentes) {
    const toma = Math.min(falta, Math.max(disponibleDe(lote) - (usado.get(lote.id) ?? 0), 0));
    if (toma > 0) tomas.set(lote.id, toma);
    falta -= toma;
  }
  dejarEnElUltimo(tomas, { falta, sinTomas: vigentes.at(-1)?.id });
  return Object.fromEntries([...tomas].map(([loteId, cantidad]) => [loteId, comoTexto(cantidad)]));
}

/** Lo elegido por la persona se conserva mientras sus lotes sigan ahí y se puedan sacar. */
function sigueSirviendo(reparto: Reparto, { lotes }: ParteConLote, { hoy, autoriza }: ReglasDeLotes): boolean {
  const elegibles = new Set((autoriza ? lotes : lotesVigentes(lotes, hoy)).map((lote) => lote.id));
  return Object.keys(reparto).every((loteId) => elegibles.has(loteId));
}

export interface AjusteDeParte {
  previa: EleccionDeLotes | undefined;
  /** Lo que las líneas anteriores ya tomaron de cada lote. */
  usado: ReadonlyMap<string, number>;
}

function eleccionPropia(parte: ParteConLote, reglas: ReglasDeLotes, previa: EleccionDeLotes): EleccionDeLotes | null {
  const { modo, reparto } = previa;
  if (modo === 'fuera') return permiteFueraDeLista(parte, reglas) ? { ...previa, fueraDeLista: true } : null;
  if (modo === 'propuesto' || !sigueSirviendo(reparto, parte, reglas)) return null;
  if (modo === 'repartido') return { ...previa, fueraDeLista: false };
  const [loteId] = Object.keys(reparto);
  return { ...previa, fueraDeLista: false, reparto: { [loteId!]: comoTexto(parte.cantidad) } };
}

export function ajustarParte(
  parte: ParteConLote,
  reglas: ReglasDeLotes,
  { previa, usado }: AjusteDeParte,
): EleccionDeLotes {
  const propia = previa && eleccionPropia(parte, reglas, previa);
  if (propia) return propia;
  const fueraDeLista = parte.lotes.length === 0 && permiteFueraDeLista(parte, reglas);
  const reparto = fueraDeLista ? {} : proponer(parte, reglas, usado);
  return { productoId: parte.productoId, modo: 'propuesto', reparto, fueraDeLista };
}

/** Lo que la persona toca en la pantalla; `ajustarParte` completa el resto. */
export function cambiarEleccion(previa: EleccionDeLotes, cambio: CambioDeLotes): EleccionDeLotes {
  const { productoId } = previa;
  if (cambio.tipo === 'proponer' || (cambio.tipo === 'fuera' && !cambio.marcada)) {
    return { productoId, modo: 'propuesto', reparto: {}, fueraDeLista: false };
  }
  if (cambio.tipo === 'fuera') return { productoId, modo: 'fuera', reparto: {}, fueraDeLista: true };
  if (cambio.tipo === 'de_uno') {
    return { productoId, modo: 'de_uno', reparto: { [cambio.loteId]: '' }, fueraDeLista: false };
  }
  const reparto = { ...previa.reparto, [cambio.loteId]: cambio.texto };
  return { productoId, modo: 'repartido', reparto, fueraDeLista: false };
}

/** Suma a `usado` lo que la elección toma de cada lote. */
export function apartar(usado: Map<string, number>, eleccion: EleccionDeLotes): void {
  for (const { loteId, cantidad } of tomasDe(eleccion.reparto)) {
    usado.set(loteId, (usado.get(loteId) ?? 0) + (enDiezmilesimas(cantidad) ?? 0));
  }
}

const conUnidad = ({ unidad }: ParteConLote, diezmilesimas: number): string =>
  formatearCantidadDeInventario(comoTexto(diezmilesimas), unidad);

function problemaSinTomas(parte: ParteConLote, { hoy, autoriza }: ReglasDeLotes): string {
  if (soloVencidos(parte, hoy) && !autoriza) return `«${parte.nombre}»: ${SOLO_QUEDA_VENCIDO}`;
  if (parte.lotes.length === 0) return `«${parte.nombre}»: no hay lotes con existencia.`;
  return `Elija el lote de «${parte.nombre}».`;
}

const hayMalEscritas = (reparto: Reparto): boolean =>
  Object.values(reparto).some((texto) => enDiezmilesimas(texto) === null);

function problemaDeLaSuma(parte: ParteConLote, suma: number): string | null {
  if (suma === parte.cantidad) return null;
  const pedida = conUnidad(parte, parte.cantidad);
  return `«${parte.nombre}»: reparta exactamente ${pedida} entre sus lotes (lleva ${conUnidad(parte, suma)}).`;
}

/** Qué falta corregir antes de cobrar o entregar; `null` si suma exactamente lo pedido o el lote no está en la lista. */
export function problemaDeParte(
  parte: ParteConLote,
  eleccion: EleccionDeLotes | undefined,
  reglas: ReglasDeLotes,
): string | null {
  if (eleccion?.fueraDeLista || parte.cantidad === 0) return null;
  const reparto = eleccion?.reparto ?? {};
  if (hayMalEscritas(reparto)) {
    return `Escriba cantidades válidas en los lotes de «${parte.nombre}».`;
  }
  const tomas = tomasDe(reparto);
  if (tomas.length === 0) return problemaSinTomas(parte, reglas);
  const suma = tomas.reduce((total, toma) => total + enDiezmilesimas(toma.cantidad)!, 0);
  return problemaDeLaSuma(parte, suma);
}

function avisoDelLoteCorto(
  { lote, cantidad }: { lote: LoteDelMostrador; cantidad: string },
  { unidad }: ParteConLote,
  { sinExistencia }: ReglasDeLotes,
): string {
  const hay = formatearCantidadDeInventario(lote.disponible, unidad);
  if (sinExistencia === 'bloquear') return `El lote elegido tiene ${hay}. Baje la cantidad o elija otro lote.`;
  const pedido = formatearCantidadDeInventario(cantidad, unidad);
  return `El lote tiene ${hay}. Puede vender ${pedido}: la venta quedará por descargar hasta que corrija el lote o la existencia.`;
}

/** El lote que no tiene lo que se le pide. */
export function faltaEnLotes(
  parte: ParteConLote,
  eleccion: EleccionDeLotes | undefined,
  reglas: ReglasDeLotes,
): string | null {
  if (soloVencidos(parte, reglas.hoy) && !reglas.autoriza) return SOLO_QUEDA_VENCIDO;
  for (const { loteId, cantidad } of tomasDe(eleccion?.reparto ?? {})) {
    const lote = parte.lotes.find((candidato) => candidato.id === loteId);
    if (lote && Number(cantidad) > Number(lote.disponible)) {
      return avisoDelLoteCorto({ lote, cantidad }, parte, reglas);
    }
  }
  return null;
}

/** Los lotes elegidos de una parte. */
export const lotesElegidos = (parte: ParteConLote, eleccion: EleccionDeLotes): LoteDelMostrador[] =>
  tomasDe(eleccion.reparto).flatMap(({ loteId }) => parte.lotes.filter((lote) => lote.id === loteId));

export const hayVencidoElegido = (parte: ParteConLote, eleccion: EleccionDeLotes, hoy: string): boolean =>
  lotesElegidos(parte, eleccion).some((lote) => estaVencido(lote, hoy));
