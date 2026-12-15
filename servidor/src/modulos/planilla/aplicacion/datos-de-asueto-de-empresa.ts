import type { DatosDeAsuetoDeEmpresa } from '../dominio/asueto-de-empresa.js';
import type { SolicitudDeAsuetoDeEmpresa } from './dto/asueto-de-empresa.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeAsuetoDeEmpresa(solicitud: SolicitudDeAsuetoDeEmpresa): DatosDeAsuetoDeEmpresa {
  return { ...solicitud };
}
