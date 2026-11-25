import { eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SolicitudDto } from '../../aplicacion/dto/solicitud.dto.js';
import type {
  ConsultasDeSolicitudes,
  RepositorioDeSolicitudes,
} from '../../aplicacion/puertos/repositorio-de-solicitudes.js';
import type { Solicitud } from '../../dominio/solicitud.js';
import { mapeadorDeSolicitud } from './solicitud.mapeador.js';
import { solicitudes } from './solicitudes.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeSolicitudesDrizzle implements RepositorioDeSolicitudes, ConsultasDeSolicitudes {
  async agregar(solicitud: Solicitud): Promise<void> {
    await transaccionEnCurso().insert(solicitudes).values(mapeadorDeSolicitud.aFila(solicitud));
  }

  async obtener(solicitudId: string): Promise<SolicitudDto> {
    const [fila] = await transaccionEnCurso().select().from(solicitudes).where(eq(solicitudes.id, solicitudId));
    if (!fila) throw new RecursoNoEncontrado('La solicitud');
    return mapeadorDeSolicitud.aDto(fila);
  }
}
