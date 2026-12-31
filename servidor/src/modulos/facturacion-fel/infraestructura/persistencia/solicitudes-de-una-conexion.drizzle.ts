import { and, count, eq, inArray, notInArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SolicitudesDeUnaConexion } from '../../aplicacion/puertos/cambio-de-certificador.js';
import { TIPOS_DE_NOTA } from '../../dominio/conexion.js';
import { RepositorioDeSolicitudesDrizzle } from './repositorio-de-solicitudes.drizzle.js';
import { solicitudes } from './solicitudes.tablas.js';

/** Pendiente es que nunca llegó al certificador: se puede mandar a otro. */
const sinEnviar = (conexionId: string, tiposDte: readonly string[]) =>
  and(
    eq(solicitudes.conexionId, conexionId),
    eq(solicitudes.estado, 'pendiente'),
    eq(solicitudes.operacion, 'emitir'),
    eq(solicitudes.clase, 'documento'),
    inArray(solicitudes.tipoDte, [...tiposDte]),
    notInArray(solicitudes.tipoDte, [...TIPOS_DE_NOTA]),
  );

export class SolicitudesDeUnaConexionDrizzle
  extends RepositorioDeSolicitudesDrizzle
  implements SolicitudesDeUnaConexion
{
  async porPasar(conexionId: string, tiposDte: readonly string[]): Promise<number> {
    if (tiposDte.length === 0) return 0;
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(solicitudes)
      .where(sinEnviar(conexionId, tiposDte));
    return fila!.total;
  }

  async pasar({ anteriorId, nuevaId, tiposDte }: { anteriorId: string; nuevaId: string; tiposDte: readonly string[] }) {
    if (tiposDte.length === 0) return 0;
    const pasadas = await transaccionEnCurso()
      .update(solicitudes)
      .set({ conexionId: nuevaId, proximoIntentoEn: new Date() })
      .where(sinEnviar(anteriorId, tiposDte))
      .returning({ id: solicitudes.id });
    return pasadas.length;
  }
}
