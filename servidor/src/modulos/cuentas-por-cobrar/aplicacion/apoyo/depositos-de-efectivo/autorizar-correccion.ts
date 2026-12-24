import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { AutorizadorSinPermiso } from '../../../dominio/errores-de-autorizaciones.js';
import { AutorizacionRequerida } from '../../../dominio/errores-de-turnos.js';
import type { ConsultasDeCajas } from '../../puertos/puertos-de-cajas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { autorizarAnulacion, type DependenciasDeAutorizarAnulacion } from '../autorizaciones/autorizar-anulacion.js';
import type { DependenciasDeDepositar } from './dependencias-de-depositos.js';
import type { PiezasDeCorreccion } from './preparar-correccion.js';

export type DependenciasDeCorregir = DependenciasDeDepositar &
  PiezasDeCorreccion &
  DependenciasDeAutorizarAnulacion & {
    cajas: Pick<ConsultasDeCajas, 'listar'>;
    permisosDeUsuario: PermisosDeUsuario;
  };

/** Corregir, y autorizarlo, pide poder anular un depósito y poder depositar. */
const PERMISOS_PARA_CORREGIR = [
  'cuentas-por-cobrar.cobros.anular-deposito-de-efectivo',
  'cuentas-por-cobrar.cobros.depositar-efectivo',
];

export const puedeCorregirDepositos = (asignaciones: Parameters<typeof tienePermiso>[0]): boolean =>
  PERMISOS_PARA_CORREGIR.every((permiso) => tienePermiso(asignaciones, permiso));

/** La caja donde viven las autorizaciones de lo que no pasa por caja. */
export async function cajaDirectaDe(cajas: Pick<ConsultasDeCajas, 'listar'>) {
  const directa = (await cajas.listar()).find(({ clase }) => clase === 'directa');
  if (!directa) throw new AutorizacionRequerida();
  return { id: directa.id, clase: directa.clase };
}

/**
 * Gasta la autorización de una corrección y vuelve a exigir los dos permisos a quien la dio.
 * @returns el id de la autorización gastada.
 */
export async function autorizarCorreccion(
  dependencias: DependenciasDeCorregir,
  operador: Operador,
  pedida: {
    plan: { anterior: { id: string }; hash: string; calculado: { totalDeRecibosCentavos: number } };
    autorizacionId: string | undefined;
  },
): Promise<string> {
  const { plan, autorizacionId } = pedida;
  if (!autorizacionId) throw new AutorizacionRequerida();
  const autorizadaPor = await autorizarAnulacion(dependencias, {
    ...{ operador, accion: 'corregir_deposito', autorizacionId, huella: plan.hash, permisoDelPasado: null },
    caja: await cajaDirectaDe(dependencias.cajas),
    referencia: plan.anterior.id,
    montoEnCentavos: plan.calculado.totalDeRecibosCentavos,
  });
  const suyos = await dependencias.permisosDeUsuario.enCuenta(autorizadaPor, operador.cuentaId);
  if (!puedeCorregirDepositos(suyos)) throw new AutorizadorSinPermiso();
  return autorizacionId;
}
