import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { reglaDeLaSolicitud } from '../../../dominio/acciones-autorizables.js';
import { AutorizadorSinPermiso } from '../../../dominio/errores-de-autorizaciones.js';
import type { ClaseDeCaja } from '../../../dominio/caja.js';
import type { Reclasificacion } from '../../../dominio/descarga-de-venta.js';
import type { AutorizacionesDeCaja, ConsultasDeAutorizantes } from '../../puertos/puertos-de-autorizaciones.js';
import type { ConsultasDeAccesosACajas } from '../../puertos/puertos-de-cajas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { AutorizacionesDeVenta } from '../ventas/autorizaciones-de-venta.js';
import { Autorizantes } from './autorizantes.js';

export interface DependenciasDeAutorizarAnulacion {
  autorizaciones: AutorizacionesDeCaja;
  accesos: ConsultasDeAccesosACajas;
  autorizantes: ConsultasDeAutorizantes;
  permisosDeUsuario: PermisosDeUsuario;
}

export interface AnulacionPorAutorizar {
  operador: Operador;
  accion: 'anular_venta' | 'anular_recibo';
  caja: { id: string; clase: ClaseDeCaja };
  /** La venta o el cobro que se anula. */
  referencia: string;
  montoEnCentavos: number;
  autorizacionId: string | null;
  /** El permiso que además se exige a quien autoriza cuando se anula algo del pasado; nulo si no lo es. */
  permisoDelPasado: string | null;
  /** Solo al anular una venta con merma o salida especial: quien autoriza también aprueba el faltante. */
  reclasificacion?: Reclasificacion | null;
}

/**
 * Gasta la autorización de una anulación (§4.8). Quien la pide dice si es del pasado, pero aquí se sabe de verdad: la
 * autoaprobación se vuelve a comprobar y a quien autorizó se le exige el permiso del momento.
 * @returns quién autorizó.
 * @throws AutorizacionRequerida, AutorizacionInvalida, AutorizacionRechazada o AutorizadorSinPermiso.
 */
export async function autorizarAnulacion(
  dependencias: DependenciasDeAutorizarAnulacion,
  { operador, accion, caja, permisoDelPasado, ...anulacion }: AnulacionPorAutorizar,
): Promise<string> {
  const { autorizacionId, referencia, montoEnCentavos, reclasificacion = null } = anulacion;
  const consumida = await new AutorizacionesDeVenta(dependencias.autorizaciones).gastar(operador, {
    autorizacionId,
    operacion: { accion, cajaId: caja.id, referencia, montoEnCentavos, reclasificacion },
  });
  if (consumida.autorizadaPor === operador.usuarioId) {
    const regla = reglaDeLaSolicitud({ accion, delPasado: permisoDelPasado !== null });
    await new Autorizantes(dependencias).exigirQueSePuedaAutoaprobar({ operador, caja, regla });
    return consumida.autorizadaPor;
  }
  if (!permisoDelPasado) return consumida.autorizadaPor;
  const deQuienAutorizo = await dependencias.permisosDeUsuario.enCuenta(consumida.autorizadaPor, operador.cuentaId);
  if (!tienePermiso(deQuienAutorizo, permisoDelPasado)) throw new AutorizadorSinPermiso();
  return consumida.autorizadaPor;
}
