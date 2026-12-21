import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultaDeProteccionDeMaternidad,
  ProteccionEnFecha,
} from '../../aplicacion/puertos/puertos-de-proteccion-de-maternidad.js';

/**
 * Responde sin abrir la tabla: usa las funciones `security definer` de las migraciones de PL-EL, que filtran por la empresa de la
 * transacción y devuelven solo ids y un sí o un no. Se llaman después de comprobar la persona con la seguridad por filas.
 */
export class ConsultaDeProteccionesDrizzle implements ConsultaDeProteccionDeMaternidad {
  async protegidasEn(entrada: {
    trabajadorIds: string[];
    relacionIds: string[];
    fecha: string;
  }): Promise<ProteccionEnFecha[]> {
    const { trabajadorIds, relacionIds, fecha } = entrada;
    if (trabajadorIds.length === 0) return [];
    const { rows } = await transaccionEnCurso().execute<{
      trabajador_id: string;
      proteccion_id: string;
      autorizada: boolean;
      autorizacion_posterior: boolean;
    }>(
      sql`select trabajador_id, proteccion_id, autorizada, autorizacion_posterior from planilla.personas_con_proteccion(${arreglo(trabajadorIds)}, ${fecha}::date, ${arreglo(relacionIds)})`,
    );
    return rows.map((fila) => ({
      trabajadorId: fila.trabajador_id,
      proteccionId: fila.proteccion_id,
      autorizada: fila.autorizada,
      autorizacionPosterior: fila.autorizacion_posterior,
    }));
  }

  async conRegistro(trabajadorIds: string[]): Promise<string[]> {
    if (trabajadorIds.length === 0) return [];
    const { rows } = await transaccionEnCurso().execute<{ id: string }>(
      sql`select planilla.personas_con_registro_de_maternidad(${arreglo(trabajadorIds)}) as id`,
    );
    return rows.map((fila) => fila.id);
  }
}

const arreglo = (ids: string[]) => sql`${`{${ids.join(',')}}`}::uuid[]`;
