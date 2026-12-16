import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CausaDeFin, DatosDeTerminacionEnLote } from '../../servicios/trabajadores.api';
import { CAUSA_DE_TEMPORADA, exigeConstanciaEscrita } from './causas-de-fin';
import { OPCIONES_DE_CAUSA_DE_FIN } from './opciones-de-trabajador';

/** Lo que se escribe en «Terminar temporada»: a quiénes, desde cuándo, por qué y la casilla de inamovilidad (una por lote). */
export interface EdicionDeTemporada {
  fechaDeFin: string;
  /** Solo una causa de lote (`CAUSAS_DE_LOTE`): fin de plazo u obra o despido injustificado. */
  causaDeFin: CausaDeFin;
  confirmoSinInamovilidad: boolean;
  /** Las personas marcadas, por su identificador. */
  elegidas: Record<string, true>;
  /** Otra causa para quien no va con la del lote; la persona sin causa propia usa la del lote. */
  causasPorTrabajador: Record<string, CausaDeFin>;
  /** Las personas que se pasaron a «Otra causa»: hasta elegirles una no se puede enviar. */
  conOtraCausa: Record<string, true>;
  /** Las personas con renuncia o mutuo acuerdo cuyo escrito firmado se confirmó (una casilla por persona). */
  constanciasPorEscrito: Record<string, true>;
  /** Quienes el servidor dijo que no pueden terminar por fin de plazo u obra: otra causa o fuera del lote. */
  sinCalzar: string[];
}

export const temporadaNueva = (): EdicionDeTemporada => ({
  fechaDeFin: '',
  causaDeFin: CAUSA_DE_TEMPORADA,
  confirmoSinInamovilidad: false,
  elegidas: {},
  causasPorTrabajador: {},
  conOtraCausa: {},
  constanciasPorEscrito: {},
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

const sin = <V>(registro: Record<string, V>, id: string): Record<string, V> =>
  Object.fromEntries(Object.entries(registro).filter(([clave]) => clave !== id));

/** Saca a una persona del lote y olvida todo lo suyo: su causa, su casilla del escrito y su aviso. */
export function quitarDelLote(edicion: EdicionDeTemporada, trabajadorId: string): EdicionDeTemporada {
  return {
    ...edicion,
    elegidas: sin(edicion.elegidas, trabajadorId),
    causasPorTrabajador: sin(edicion.causasPorTrabajador, trabajadorId),
    conOtraCausa: sin(edicion.conOtraCausa, trabajadorId),
    constanciasPorEscrito: sin(edicion.constanciasPorEscrito, trabajadorId),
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

/** Cambia la causa del lote. Si ya no es fin de plazo u obra, el aviso del servidor deja de valer: nadie queda trabado. */
export function conCausaDelLote(edicion: EdicionDeTemporada, causa: CausaDeFin): EdicionDeTemporada {
  const iguales = Object.keys(edicion.causasPorTrabajador).filter((id) => edicion.causasPorTrabajador[id] === causa);
  const cambio = iguales.reduce((resto, id) => conCausaPropia(resto, id, causa), { ...edicion, causaDeFin: causa });
  return { ...cambio, sinCalzar: causa === CAUSA_DE_TEMPORADA ? cambio.sinCalzar : [] };
}

/** Pasa a una persona a «Otra causa»: debe elegirle una (o quitarla) antes de enviar. */
export const conOtraCausa = (edicion: EdicionDeTemporada, trabajadorId: string): EdicionDeTemporada => ({
  ...edicion,
  conOtraCausa: { ...edicion.conOtraCausa, [trabajadorId]: true },
});

/**
 * Pone otra causa a una persona. Con `null` queda sin causa (pendiente); con la misma del lote vuelve al lote. Una causa
 * que no es renuncia ni mutuo acuerdo olvida la casilla del escrito firmado.
 */
export function conCausaPropia(
  edicion: EdicionDeTemporada,
  trabajadorId: string,
  causa: CausaDeFin | null,
): EdicionDeTemporada {
  const sinCausa = {
    ...edicion,
    causasPorTrabajador: sin(edicion.causasPorTrabajador, trabajadorId),
    constanciasPorEscrito: sin(edicion.constanciasPorEscrito, trabajadorId),
  };
  if (causa === null) return sinCausa;
  if (causa === edicion.causaDeFin) {
    return { ...sinCausa, conOtraCausa: sin(edicion.conOtraCausa, trabajadorId) };
  }
  return {
    ...edicion,
    causasPorTrabajador: { ...edicion.causasPorTrabajador, [trabajadorId]: causa },
    conOtraCausa: { ...edicion.conOtraCausa, [trabajadorId]: true },
    constanciasPorEscrito: exigeConstanciaEscrita(causa)
      ? edicion.constanciasPorEscrito
      : sinCausa.constanciasPorEscrito,
  };
}

/** Marca o desmarca que a esta persona le consta por escrito y firmado su renuncia o mutuo acuerdo. */
export function conConstanciaEscrita(edicion: EdicionDeTemporada, trabajadorId: string, consta: boolean) {
  const constanciasPorEscrito = consta
    ? { ...edicion.constanciasPorEscrito, [trabajadorId]: true as const }
    : sin(edicion.constanciasPorEscrito, trabajadorId);
  return { ...edicion, constanciasPorEscrito };
}

/**
 * Las personas marcadas que van aparte, con otra causa: las que se pasaron a «Otra causa» y las que el servidor rechazó
 * por fin de plazo u obra, sea cual sea la causa del lote (una persona con fin de plazo propio en un lote de despido
 * también se rechaza).
 */
export function personasConOtraCausa(edicion: EdicionDeTemporada): string[] {
  const ids = new Set([...Object.keys(edicion.conOtraCausa), ...edicion.sinCalzar]);
  return [...ids].filter((id) => edicion.elegidas[id]);
}

/** Las marcadas que el servidor rechazó y siguen con fin de plazo u obra (la del lote o la propia): hay que cambiarles la causa. */
export const rechazadasPorElServidor = (edicion: EdicionDeTemporada): string[] =>
  edicion.sinCalzar.filter(
    (id) => edicion.elegidas[id] && (edicion.causasPorTrabajador[id] ?? edicion.causaDeFin) === CAUSA_DE_TEMPORADA,
  );

/** Quienes siguen sin una causa que les sirva: sin causa elegida, o rechazadas por el servidor y aún con fin de plazo. */
export const pendientesDeCausa = (edicion: EdicionDeTemporada): string[] => {
  const rechazadas = rechazadasPorElServidor(edicion);
  return personasConOtraCausa(edicion).filter(
    (id) => edicion.causasPorTrabajador[id] === undefined || rechazadas.includes(id),
  );
};

/** Quienes tienen renuncia o mutuo acuerdo y falta confirmar que consta por escrito y firmado. */
export const sinConstanciaEscrita = (edicion: EdicionDeTemporada): string[] =>
  idsElegidos(edicion).filter(
    (id) => exigeConstanciaEscrita(edicion.causasPorTrabajador[id]) && edicion.constanciasPorEscrito[id] !== true,
  );

/** Lo que falta antes de enviar, por campo. */
export function problemasDeTemporada(edicion: EdicionDeTemporada): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!edicion.fechaDeFin) problemas.fechaDeFin = 'Escriba el último día de trabajo de este grupo.';
  if (!idsElegidos(edicion).length) problemas.personas = 'Marque al menos a una persona.';
  if (!edicion.confirmoSinInamovilidad) {
    problemas.confirmoSinInamovilidad = 'Confirme que nadie del grupo tiene inamovilidad.';
  }
  if (pendientesDeCausa(edicion).length) {
    problemas.personas = 'Falta la causa de algunas personas: cámbieles la causa o quítelas del lote.';
  }
  if (sinConstanciaEscrita(edicion).length) {
    problemas.constancias =
      'Marque «Consta por escrito y firmado por el trabajador» en cada renuncia o mutuo acuerdo, o elija otra causa.';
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
  const constancias = Object.keys(propias).filter(
    (id) => exigeConstanciaEscrita(propias[id]) && edicion.constanciasPorEscrito[id],
  );
  return {
    trabajadorIds: ids,
    fechaDeFin: edicion.fechaDeFin,
    causaDeFin: edicion.causaDeFin,
    confirmoSinInamovilidad: edicion.confirmoSinInamovilidad,
    ...(Object.keys(propias).length ? { causasPorTrabajador: propias } : {}),
    ...(constancias.length ? { constanciasPorEscrito: constancias } : {}),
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
