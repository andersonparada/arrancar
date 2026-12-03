import type { Caja, DatosDeCaja } from '../dominio/caja.js';
import type { CajaDto, SolicitudDeCaja } from './dto/caja.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeCaja(solicitud: SolicitudDeCaja): DatosDeCaja {
  return { ...solicitud };
}

/** La caja como la ve la pantalla, sin volver a leerla (la localidad y la bodega se muestran por su id). */
export function dtoDeCaja(caja: Caja): CajaDto {
  const { id, empresaId, ...datos } = caja.instantanea();
  return { ...datos, id: id.valor, localidadNombre: null, bodegaNombre: null };
}
