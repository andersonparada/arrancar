import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { reglaDeLaSolicitud } from '../../../dominio/acciones-autorizables.js';
import { AutorizadorCobroElDinero, AutorizadorSinPermiso } from '../../../dominio/errores-de-autorizaciones.js';
import { AutorizacionRequerida } from '../../../dominio/errores-de-turnos.js';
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
  accion:
    | 'anular_venta'
    | 'anular_recibo'
    | 'devolver_otro_medio'
    | 'corregir_deposito'
    | 'devolver_venta'
    | 'anular_devolucion_de_venta'
    | 'rebajar_venta';
  /** La huella ya calculada por el servidor (venta sin caja); sin ella, la fórmula común. */
  huella?: string;
  /** Quienes vendieron o cobraron, si la devolución dice que no se cobró. */
  vetables?: readonly string[];
  caja: { id: string; clase: ClaseDeCaja };
  /** La venta o el cobro que se anula. */
  referencia: string;
  montoEnCentavos: number;
  autorizacionId: string | null;
  /** El permiso que además se exige a quien autoriza cuando se anula algo del pasado; nulo si no lo es. */
  permisoDelPasado: string | null;
  /** Solo al anular una venta con merma o salida especial: quien autoriza también aprueba el faltante. */
  reclasificacion?: Reclasificacion | null;
  /** Solo al anular una venta con factura. */
  causa?: string | null;
}

/**
 * Gasta la autorización de una anulación (§4.8). Quien la pide dice si es del pasado, pero aquí se sabe de verdad: la
 * autoaprobación se vuelve a comprobar y a quien autorizó se le exige el permiso del momento.
 * @returns quién autorizó.
 * @throws AutorizacionRequerida, AutorizacionInvalida, AutorizacionRechazada o AutorizadorSinPermiso.
 */
export async function autorizarAnulacion(
  dependencias: DependenciasDeAutorizarAnulacion,
  anulacion: AnulacionPorAutorizar,
): Promise<string> {
  const { operador, accion, caja, permisoDelPasado, vetables = [] } = anulacion;
  const consumida = await gastar(dependencias, anulacion);
  const autorizantes = new Autorizantes(dependencias);
  const base = reglaDeLaSolicitud({ accion, delPasado: permisoDelPasado !== null });
  const vetados = vetables.length ? await autorizantes.vetadosQueRigen({ operador, caja, regla: base }, vetables) : [];
  if (vetados.includes(consumida.autorizadaPor)) throw new AutorizadorCobroElDinero();
  if (consumida.autorizadaPor === operador.usuarioId) {
    await autorizantes.exigirQueSePuedaAutoaprobar({ operador, caja, regla: { ...base, vetados } });
    return consumida.autorizadaPor;
  }
  if (!permisoDelPasado) return consumida.autorizadaPor;
  const deQuienAutorizo = await dependencias.permisosDeUsuario.enCuenta(consumida.autorizadaPor, operador.cuentaId);
  if (!tienePermiso(deQuienAutorizo, permisoDelPasado)) throw new AutorizadorSinPermiso();
  return consumida.autorizadaPor;
}

function gastar(dependencias: DependenciasDeAutorizarAnulacion, anulacion: AnulacionPorAutorizar) {
  const { operador, accion, caja, huella, autorizacionId, referencia, montoEnCentavos } = anulacion;
  const autorizaciones = new AutorizacionesDeVenta(dependencias.autorizaciones);
  if (huella) {
    if (!autorizacionId) throw new AutorizacionRequerida();
    return autorizaciones.gastarPorHuella(operador, {
      ...{ autorizacionId, accion, cajaId: caja.id, hash: huella, montoEnCentavos },
    });
  }
  const { reclasificacion = null, causa = null } = anulacion;
  return autorizaciones.gastar(operador, {
    autorizacionId,
    // La corrección de un depósito y la devolución por otro medio llegan siempre con su huella.
    operacion: {
      accion: accion as 'anular_venta' | 'anular_recibo',
      cajaId: caja.id,
      referencia,
      montoEnCentavos,
      reclasificacion,
      causa,
    },
  });
}
