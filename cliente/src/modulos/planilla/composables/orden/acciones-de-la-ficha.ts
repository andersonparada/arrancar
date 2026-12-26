/** Qué botones lleva la ficha de una orden según los permisos, el estado y lo que ya está pedido. */
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { Autorizacion } from '../../servicios/embargos.tipos';
import { partesDeLaOrden, type OpcionDeCorreccion } from '../embargos/correccion-de-la-orden';

export interface PermisosDeLaFicha {
  verMontos: boolean;
  editar: boolean;
  anular: boolean;
  crear: boolean;
}

export interface AccionesDeLaFicha {
  /** Completar datos, corregir la recepción y cambiar la entrega, con su porqué si hoy no se puede. */
  correcciones: OpcionDeCorreccion[];
  registrarResolucion: boolean;
  anotarInforme: boolean;
  /** Anulada por una sola persona: falta que otra confirme el error. */
  confirmarAnulacion: boolean;
}

/** Si la anulación ya se confirmó o se pidió confirmar, no se vuelve a ofrecer. */
const faltaConfirmar = (orden: Descuento, autorizaciones: readonly Autorizacion[]): boolean =>
  orden.estado === 'anulado' &&
  !autorizaciones.some(({ tipo, estado }) => tipo === 'anular' && (estado === 'autorizada' || estado === 'solicitada'));

export function accionesDeLaFicha(
  orden: Descuento,
  autorizaciones: readonly Autorizacion[],
  permisos: PermisosDeLaFicha,
): AccionesDeLaFicha {
  const vigente = orden.estado !== 'anulado';
  const editar = permisos.verMontos && permisos.editar;
  return {
    correcciones: vigente && editar && orden.orden ? partesDeLaOrden(orden) : [],
    registrarResolucion: vigente && editar,
    anotarInforme: permisos.crear,
    confirmarAnulacion: permisos.verMontos && permisos.anular && faltaConfirmar(orden, autorizaciones),
  };
}
