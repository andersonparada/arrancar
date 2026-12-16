import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type {
  CausaDeFin,
  DatosDeTerminacionEnLote,
  ResultadoDeTerminacionEnLote,
  Trabajador,
} from '../../servicios/trabajadores.api';
import { filtrarTrabajadores } from './filtros-de-trabajadores';
import { OPCIONES_DE_CAUSA_DE_FIN } from './opciones-de-trabajador';

/** Lo que se escribe en «Terminar temporada»: a quiénes, desde cuándo, por qué y la casilla de inamovilidad (una por lote). */
export interface EdicionDeTemporada {
  fechaDeFin: string;
  causaDeFin: CausaDeFin;
  confirmoSinInamovilidad: boolean;
  /** Las personas marcadas, por su identificador. */
  elegidas: Record<string, true>;
  /** Otra causa para quien no calza con la del lote; la persona sin causa propia usa la del lote. */
  causasPorTrabajador: Record<string, CausaDeFin>;
  /** Quienes el servidor dijo que no pueden terminar con la causa del lote: hay que cambiarles la causa o quitarlas. */
  sinCalzar: string[];
}

/** Por omisión la causa de quien termina su temporada. */
export const CAUSA_DE_TEMPORADA: CausaDeFin = 'fin_de_plazo_u_obra';

export const temporadaNueva = (): EdicionDeTemporada => ({
  fechaDeFin: '',
  causaDeFin: CAUSA_DE_TEMPORADA,
  confirmoSinInamovilidad: false,
  elegidas: {},
  causasPorTrabajador: {},
  sinCalzar: [],
});

/** Los identificadores de las personas marcadas. */
export const idsElegidos = (edicion: Pick<EdicionDeTemporada, 'elegidas'>): string[] => Object.keys(edicion.elegidas);

/** Marca o desmarca a una persona; al desmarcarla también se olvida su causa propia y su aviso. */
export function alternarPersona(edicion: EdicionDeTemporada, trabajadorId: string): EdicionDeTemporada {
  const elegidas = { ...edicion.elegidas };
  if (elegidas[trabajadorId]) return quitarDelLote(edicion, trabajadorId);
  elegidas[trabajadorId] = true;
  return { ...edicion, elegidas };
}

/** Saca a una persona del lote. */
export function quitarDelLote(edicion: EdicionDeTemporada, trabajadorId: string): EdicionDeTemporada {
  const elegidas = { ...edicion.elegidas };
  const causasPorTrabajador = { ...edicion.causasPorTrabajador };
  delete elegidas[trabajadorId];
  delete causasPorTrabajador[trabajadorId];
  return {
    ...edicion,
    elegidas,
    causasPorTrabajador,
    sinCalzar: edicion.sinCalzar.filter((id) => id !== trabajadorId),
  };
}

/** Marca a todas las personas indicadas (las visibles con el filtro) sin soltar las que ya estaban marcadas. */
export function marcarTodas(edicion: EdicionDeTemporada, ids: string[]): EdicionDeTemporada {
  const elegidas = { ...edicion.elegidas };
  for (const id of ids) elegidas[id] = true;
  return { ...edicion, elegidas };
}

/** Quita la marca a las personas indicadas. */
export const desmarcarTodas = (edicion: EdicionDeTemporada, ids: string[]): EdicionDeTemporada =>
  ids.reduce(quitarDelLote, edicion);

/** Pone otra causa a una persona; con `null` vuelve a la del lote. */
export function conCausaPropia(
  edicion: EdicionDeTemporada,
  trabajadorId: string,
  causa: CausaDeFin | null,
): EdicionDeTemporada {
  const causasPorTrabajador = { ...edicion.causasPorTrabajador };
  if (causa === null || causa === edicion.causaDeFin) delete causasPorTrabajador[trabajadorId];
  else causasPorTrabajador[trabajadorId] = causa;
  return { ...edicion, causasPorTrabajador };
}

/** Quienes siguen sin una causa que les sirva: el servidor los marcó y no se les cambió la causa ni se quitaron. */
export const pendientesDeCausa = (edicion: EdicionDeTemporada): string[] =>
  edicion.sinCalzar.filter((id) => edicion.elegidas[id] && edicion.causasPorTrabajador[id] === undefined);

/** Lo que falta antes de enviar, por campo. */
export function problemasDeTemporada(edicion: EdicionDeTemporada): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!edicion.fechaDeFin) problemas.fechaDeFin = 'Escriba el último día de trabajo de este grupo.';
  if (!idsElegidos(edicion).length) problemas.personas = 'Marque al menos a una persona.';
  if (!edicion.confirmoSinInamovilidad) {
    problemas.confirmoSinInamovilidad = 'Confirme que nadie del grupo tiene inamovilidad.';
  }
  if (pendientesDeCausa(edicion).length) {
    problemas.personas = 'A algunas personas no les corresponde esa causa: cámbieles la causa o quítelas del lote.';
  }
  return problemas;
}

/** Lo que se manda: la causa propia solo de quienes siguen en el lote. */
export function datosDeTemporada(edicion: EdicionDeTemporada): DatosDeTerminacionEnLote {
  const ids = idsElegidos(edicion);
  const propias: Record<string, CausaDeFin> = {};
  for (const id of ids) {
    const causa = edicion.causasPorTrabajador[id];
    if (causa) propias[id] = causa;
  }
  return {
    trabajadorIds: ids,
    fechaDeFin: edicion.fechaDeFin,
    causaDeFin: edicion.causaDeFin,
    confirmoSinInamovilidad: edicion.confirmoSinInamovilidad,
    ...(Object.keys(propias).length ? { causasPorTrabajador: propias } : {}),
  };
}

/** Lo que va a pasar, dicho antes de confirmar. */
export function resumenDeTemporada(edicion: EdicionDeTemporada): string {
  const n = idsElegidos(edicion).length;
  const personas = n === 1 ? '1 persona' : `${n} personas`;
  const propias = Object.keys(edicion.causasPorTrabajador).length;
  const causas = propias ? ` (${propias === 1 ? '1 con otra causa' : `${propias} con otra causa`})` : '';
  return `Se terminará la relación de ${personas} con último día de trabajo el ${formatearFecha(edicion.fechaDeFin)}, por «${OPCIONES_DE_CAUSA_DE_FIN[edicion.causaDeFin]}»${causas}. A cada una se le cierra su condición vigente y deja de entrar en las planillas siguientes. Es todo o nada: si una falla, ninguna se termina. Si se equivoca, puede anular la terminación desde la ficha de cada persona.`;
}

/** Las personas que el servidor dijo que no calzan con la causa del lote (`detalles.trabajadores`); vacío si no vienen. */
export function personasQueNoCalzan(detalles: unknown): string[] {
  if (typeof detalles !== 'object' || detalles === null || !('trabajadores' in detalles)) return [];
  const { trabajadores } = detalles;
  return Array.isArray(trabajadores) ? trabajadores.filter((id): id is string => typeof id === 'string') : [];
}

/** Las personas con un aviso de la terminación, agrupadas por código para mostrar cada texto una sola vez. */
export function avisosDeLaTemporada(
  resultado: ResultadoDeTerminacionEnLote,
  nombreDe: (trabajadorId: string) => string,
): { codigo: string; nombres: string[] }[] {
  const porCodigo = new Map<string, string[]>();
  for (const { codigo, trabajadorId } of resultado.avisos) {
    porCodigo.set(codigo, [...(porCodigo.get(codigo) ?? []), nombreDe(trabajadorId)]);
  }
  return [...porCodigo].map(([codigo, nombres]) => ({
    codigo,
    nombres: nombres.sort((a, b) => a.localeCompare(b, 'es')),
  }));
}

/** Las personas que se pueden terminar: las activas, por nombre, con el filtro de grupo y de texto. */
export function personasParaTerminar(
  trabajadores: Trabajador[],
  filtro: { grupoDePagoId: string | null; texto: string },
): Trabajador[] {
  return filtrarTrabajadores(trabajadores, { texto: filtro.texto, estado: 'activos', soloIncompletos: false }).filter(
    (t) => filtro.grupoDePagoId === null || t.grupoDePagoId === filtro.grupoDePagoId,
  );
}

/** Las causas que se pueden poner a una persona que no calza con el fin de plazo. */
export const OPCIONES_DE_OTRA_CAUSA: Record<Exclude<CausaDeFin, 'fin_de_plazo_u_obra'>, string> = (() => {
  const { fin_de_plazo_u_obra: _fin, ...otras } = OPCIONES_DE_CAUSA_DE_FIN;
  return otras;
})();
