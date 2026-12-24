import type { AccionDeDescuento, Descuento } from '../../servicios/descuentos.tipos';
import { verAbonosDe, type PermisosDeAbonos } from './abono-de-descuento';
import { verReintegrosDe } from './reintegro-de-descuento';
import { camposDeLaClase } from './campos-de-la-clase';
import { verCondonacionesDe } from './condonaciones-de-descuento';

/** Los permisos de quien mira, ya resueltos (`sesion.puede`); el servidor valida igual. */
export interface PermisosDeDescuentos {
  editar: boolean;
  anular: boolean;
  crear: boolean;
  pagarAnticipos: boolean;
  reintegrar: boolean;
  condonar: boolean;
  /** Ver montos y ver embargos: lo de un embargo mueve dinero. */
  verResoluciones: boolean;
}

/** Qué botones lleva la tarjeta de un descuento. */
export interface AccionesDeDescuento {
  corregir: boolean;
  terminar: boolean;
  anular: boolean;
  pagar: boolean;
  /** Registrar «otro igual» de uno que ya terminó o se anuló. */
  otroIgual: boolean;
  /** Ver lo que la persona devolvió y, si procede, registrar otro abono. */
  abonos: boolean;
  /** Devolver lo descontado de más, o ver lo ya devuelto. */
  reintegros: boolean;
  /** Ver lo perdonado y anular lo que se condonó por error. */
  condonaciones: boolean;
  /** Lo que el juzgado comunicó sobre un embargo. */
  resoluciones: boolean;
  /** Lo que la persona podría hacer pero el servidor dice que hoy no, con el porqué. */
  bloqueos: string[];
}

/** Lo que se hace con el dinero ya movido: abonos, reintegros y condonaciones. */
function accionesDelSaldo(descuento: Descuento, permisos: PermisosDeDescuentos, abonos: PermisosDeAbonos) {
  return {
    abonos: verAbonosDe(descuento, abonos),
    reintegros: verReintegrosDe(descuento, { verMontos: abonos.verMontos, reintegrar: permisos.reintegrar }),
    condonaciones: permisos.condonar && verCondonacionesDe(descuento),
  };
}

const NOMBRES_DE_ACCION: Record<AccionDeDescuento, string> = {
  corregir: 'Corregir',
  terminar: 'Terminar',
  anular: 'Anular',
  pagar: 'Pagar',
  registrar_otro: 'Registrar otro igual',
};

/** El permiso que pide cada acción; un anticipo nuevo no se registra con «otro igual». */
function conPermiso(descuento: Descuento, permisos: PermisosDeDescuentos): Record<AccionDeDescuento, boolean> {
  return {
    corregir: permisos.editar,
    terminar: permisos.editar,
    anular: permisos.anular,
    pagar: permisos.pagarAnticipos,
    registrar_otro: permisos.crear && descuento.clase !== 'anticipo',
  };
}

/**
 * Las acciones que manda el servidor (con su motivo de bloqueo), recortadas a los permisos de quien mira. La pantalla ya
 * no las deduce del estado.
 */
export function accionesDeDescuento(
  descuento: Descuento,
  permisos: PermisosDeDescuentos,
  abonos: PermisosDeAbonos,
): AccionesDeDescuento {
  const puede = conPermiso(descuento, permisos);
  const posibles = (descuento.acciones ?? []).filter(({ accion }) => puede[accion]);
  const libre = (buscada: AccionDeDescuento): boolean =>
    posibles.some(({ accion, bloqueo }) => accion === buscada && bloqueo === null);
  return {
    corregir: libre('corregir'),
    terminar: libre('terminar'),
    anular: libre('anular'),
    pagar: libre('pagar'),
    otroIgual: libre('registrar_otro'),
    ...accionesDelSaldo(descuento, permisos, abonos),
    resoluciones:
      permisos.verResoluciones && camposDeLaClase(descuento.clase).esEmbargo && descuento.estado !== 'anulado',
    bloqueos: posibles
      .filter(({ bloqueo }) => bloqueo !== null)
      .map(({ accion, bloqueo }) => `${NOMBRES_DE_ACCION[accion]}: ${bloqueo}`),
  };
}
