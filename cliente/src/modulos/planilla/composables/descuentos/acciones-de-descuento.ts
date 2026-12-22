import type { Descuento } from '../../servicios/descuentos.tipos';
import { verAbonosDe, type PermisosDeAbonos } from './abono-de-descuento';
import { verReintegrosDe } from './reintegro-de-descuento';
import { verCondonacionesDe } from './condonaciones-de-descuento';

/** Los permisos de quien mira, ya resueltos (`sesion.puede`); el servidor valida igual. */
export interface PermisosDeDescuentos {
  editar: boolean;
  anular: boolean;
  crear: boolean;
  pagarAnticipos: boolean;
  reintegrar: boolean;
  condonar: boolean;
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
}

/** Lo que se hace con el dinero ya movido: abonos, reintegros y condonaciones. */
function accionesDelSaldo(descuento: Descuento, permisos: PermisosDeDescuentos, abonos: PermisosDeAbonos) {
  return {
    abonos: verAbonosDe(descuento, abonos),
    reintegros: verReintegrosDe(descuento, { verMontos: abonos.verMontos, reintegrar: permisos.reintegrar }),
    condonaciones: permisos.condonar && verCondonacionesDe(descuento),
  };
}

/**
 * Las acciones según el estado que manda el servidor y los permisos: un descuento vigente se corrige o se termina; uno
 * vigente o por pagar se anula; un anticipo por pagar se paga; uno terminado o anulado ya no se toca, solo se puede
 * registrar otro igual.
 */
export function accionesDeDescuento(
  descuento: Descuento,
  permisos: PermisosDeDescuentos,
  abonos: PermisosDeAbonos,
): AccionesDeDescuento {
  const vigente = descuento.estado === 'vigente';
  const porPagar = descuento.estado === 'por_pagar';
  const cerrado = descuento.estado === 'terminado' || descuento.estado === 'anulado';
  return {
    corregir: vigente && permisos.editar,
    terminar: vigente && permisos.editar,
    anular: (vigente || porPagar) && permisos.anular,
    pagar: porPagar && permisos.pagarAnticipos,
    otroIgual: cerrado && permisos.crear,
    ...accionesDelSaldo(descuento, permisos, abonos),
  };
}
