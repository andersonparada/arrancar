import { ACCION_DEL_COBRO_DIRECTO, huellaDeLaVentaDirecta } from '../../../dominio/cobros/controles-del-directo.js';
import { OperacionDeAutorizacionIncompleta } from '../../../dominio/errores-de-autorizaciones.js';
import type { SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';
import { hashDeAceptacionDeTurno } from '../turnos/dependencias-de-turnos.js';

/**
 * El hash que liga la autorización a su operación. Al aceptar un turno lo calcula el servidor con la caja, quien acepta
 * (el responsable) y el fondo; en las demás acciones lo trae la solicitud, calculado por quien consumirá la autorización.
 * Un cobro directo sin `cobroDirecto` es de una venta: su huella se guarda aparte y no la puede gastar «Cobrar».
 * @throws OperacionDeAutorizacionIncompleta si falta el fondo o el hash.
 */
export function hashDeLaOperacion(solicitud: SolicitudDeAutorizacion, autorizadorId: string): string {
  if (solicitud.accion === 'aceptar_turno') {
    if (solicitud.fondoInicial === null) throw new OperacionDeAutorizacionIncompleta();
    const { cajaId, fondoInicial } = solicitud;
    return hashDeAceptacionDeTurno({ cajaId, responsableId: autorizadorId, fondoInicial });
  }
  if (!solicitud.hashDeOperacion) throw new OperacionDeAutorizacionIncompleta();
  const delNavegador = solicitud.accion === ACCION_DEL_COBRO_DIRECTO && !solicitud.cobroDirecto;
  return delNavegador ? huellaDeLaVentaDirecta(solicitud.hashDeOperacion) : solicitud.hashDeOperacion;
}
