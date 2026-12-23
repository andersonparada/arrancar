import { inArray, sql } from 'drizzle-orm';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { configuracion } from '../../../core/configuracion/contexto.js';
import type {
  AlAprobarSinRepartir,
  JornadaPendiente,
  JornadasAlAprobar,
  PendienteDeJornada,
} from '../../aplicacion/puertos/puertos-de-jornadas-al-aprobar.js';
import { jornadasDeCuadrilla } from './jornadas-de-cuadrilla.tablas.js';

type Fila = { jornada_id: string; cuadrilla: string; fecha: string; personas: number; pendiente: PendienteDeJornada };

export class JornadasAlAprobarDrizzle implements JornadasAlAprobar {
  async pendientes(planillaId: string): Promise<JornadaPendiente[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(sql`
      select jornada_id, cuadrilla, fecha::text, personas, pendiente
        from planilla.jornadas_pendientes_de_la_planilla(${planillaId}::uuid)`);
    return rows.map(({ jornada_id: jornadaId, ...resto }) => ({ jornadaId, ...resto }));
  }

  async visibles(jornadaIds: string[]): Promise<Set<string>> {
    if (jornadaIds.length === 0) return new Set();
    const filas = await transaccionEnCurso()
      .select({ id: jornadasDeCuadrilla.id })
      .from(jornadasDeCuadrilla)
      .where(inArray(jornadasDeCuadrilla.id, jornadaIds));
    return new Set(filas.map(({ id }) => id));
  }

  alAprobarSinRepartir({ cuentaId, empresaId }: ContextoEmpresa): Promise<AlAprobarSinRepartir> {
    return configuracion.lector.obtener<AlAprobarSinRepartir>('planilla.cuadrillas.jornadas_sin_repartir_al_aprobar', {
      cuentaId,
      empresaId,
    });
  }
}
