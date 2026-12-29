import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type { EstadoDePartida, Partida } from '../servicios/partidas.api';

/** Lo que la pantalla necesita saber de quien opera y de la empresa para ofrecer acciones. */
export interface ContextoDeAcciones {
  puede: (permiso: string) => boolean;
  /** `contabilidad.partidas.requieren_aprobacion` de la empresa. */
  requiereAprobacion: boolean;
}

export interface AccionesDePartida {
  editar: boolean;
  eliminar: boolean;
  enviar: boolean;
  contabilizar: boolean;
  aprobar: boolean;
  devolver: boolean;
  anular: boolean;
  reversar: boolean;
  respaldo: boolean;
}

export type TonoDeEstado = 'campo' | 'trigo' | 'tierra' | 'rojo';

export const TONOS_DE_ESTADO: Record<EstadoDePartida, TonoDeEstado> = {
  borrador: 'tierra',
  por_aprobar: 'trigo',
  contabilizada: 'campo',
  anulada: 'rojo',
};

const PERMISO = 'contabilidad.partidas.';

const sinAcciones: AccionesDePartida = {
  editar: false,
  eliminar: false,
  enviar: false,
  contabilizar: false,
  aprobar: false,
  devolver: false,
  anular: false,
  reversar: false,
  respaldo: false,
};

function accionesDelBorrador({ puede, requiereAprobacion }: ContextoDeAcciones): AccionesDePartida {
  const crea = puede(`${PERMISO}crear`);
  return {
    ...sinAcciones,
    editar: crea,
    eliminar: crea,
    respaldo: crea,
    enviar: requiereAprobacion && crea,
    contabilizar: !requiereAprobacion && puede(`${PERMISO}contabilizar`),
  };
}

function accionesDeLaContabilizada({ puede }: ContextoDeAcciones, reversada: boolean): AccionesDePartida {
  return {
    ...sinAcciones,
    anular: !reversada && puede(`${PERMISO}anular`),
    reversar: !reversada && puede(`${PERMISO}reversar`),
  };
}

/**
 * Qué botones ofrecer según el estado y los permisos. Solo oculta: cada regla de fondo (período cerrado, partida ya
 * reversada, quién puede aprobar la propia) la decide el servidor y su mensaje le dice al usuario cómo corregir.
 */
export function accionesDePartida(partida: Partida, contexto: ContextoDeAcciones): AccionesDePartida {
  const acciones = accionesSegunElEstado(partida, contexto);
  return partida.tipo === 'cierre' || partida.tipo === 'traslado' ? sinTocarElCierre(acciones) : acciones;
}

/** Las partidas del cierre del año (cierre y traslado) no se cambian a mano: de un borrador solo se ofrece eliminarlo y devolver la enviada. */
const sinTocarElCierre = ({ eliminar, devolver }: AccionesDePartida): AccionesDePartida => ({
  ...sinAcciones,
  eliminar,
  devolver,
});

function accionesSegunElEstado(partida: Partida, contexto: ContextoDeAcciones): AccionesDePartida {
  if (partida.estado === 'borrador') return accionesDelBorrador(contexto);
  if (partida.estado === 'contabilizada') return accionesDeLaContabilizada(contexto, partida.reversadaPorId !== null);
  const aprueba = partida.estado === 'por_aprobar' && contexto.puede(`${PERMISO}aprobar`);
  return { ...sinAcciones, aprobar: aprueba, devolver: aprueba };
}

/** Cómo se nombra la partida en un título: «Partida 12/2026» o «Borrador» cuando todavía no tiene número. */
export function nombreDePartida(partida: Pick<Partida, 'numero' | 'anioDeNumero' | 'estado'>): string {
  if (partida.numero === null) return partida.estado === 'por_aprobar' ? 'Partida por aprobar' : 'Borrador de partida';
  return `Partida ${numeroConAnio(partida.numero, partida.anioDeNumero, '/')}`;
}

/** El período contable de la partida: «Mayo 2026» no, sino «5/2026»; el mes 13 es el de cierre del ejercicio. */
export const periodoDePartida = (partida: Pick<Partida, 'ejercicio' | 'mes'>): string =>
  partida.mes === 13 ? `Cierre ${partida.ejercicio}` : `${partida.mes}/${partida.ejercicio}`;
