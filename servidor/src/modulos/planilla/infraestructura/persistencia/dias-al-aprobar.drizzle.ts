import { inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { CUADRILLA_FUERA_DE_ALCANCE } from '../../aplicacion/casos-uso/planillas/repartos-fuera-de-alcance.js';
import type { DiasAlAprobar } from '../../aplicacion/puertos/puertos-de-dias-al-aprobar.js';
import type { PendienteDeDia, PendienteDeUnDia } from '../../dominio/dias-de-cuadrilla/dias-al-aprobar.js';
import type { DestinoRepartido } from '../../dominio/reparto/destinos-al-aprobar.js';
import { diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';

type Fila = {
  dia_id: string;
  cuadrilla: string;
  fecha: string;
  trabajador_id: string;
  llave: string;
  pendiente: PendienteDeDia;
};

/** De los días que se le pasan, los que el usuario ve por su alcance (RLS). */
export async function diasVisibles(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ id: diasDeCuadrilla.id })
    .from(diasDeCuadrilla)
    .where(inArray(diasDeCuadrilla.id, [...new Set(ids)]));
  return new Set(filas.map(({ id }) => id));
}

type FilaDeDestino = {
  labor: string;
  destino_de_la_labor: DestinoRepartido['destinoDeLaLabor'];
  destino: DestinoRepartido['destino'];
  modulo_de_rubro: DestinoRepartido['moduloDeRubro'];
};

export class DiasAlAprobarDrizzle implements DiasAlAprobar {
  async destinosDelReparto(planillaId: string): Promise<DestinoRepartido[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeDestino>(sql`
      select labor, destino_de_la_labor, destino, modulo_de_rubro
        from planilla.destinos_del_reparto(${planillaId}::uuid)`);
    return rows.map(({ destino_de_la_labor, modulo_de_rubro, ...fila }) => ({
      ...fila,
      destinoDeLaLabor: destino_de_la_labor,
      moduloDeRubro: modulo_de_rubro,
    }));
  }

  async pendientes(planillaId: string): Promise<PendienteDeUnDia[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(sql`
      select dia_id, cuadrilla, fecha::text, trabajador_id, llave, pendiente
        from planilla.dias_pendientes_de_la_planilla(${planillaId}::uuid)`);
    const seVen = await diasVisibles(rows.map((f) => f.dia_id));
    return rows.map(({ dia_id, cuadrilla, trabajador_id, ...fila }) => ({
      ...fila,
      trabajadorId: trabajador_id,
      diaId: seVen.has(dia_id) ? dia_id : null,
      cuadrilla: seVen.has(dia_id) ? cuadrilla : CUADRILLA_FUERA_DE_ALCANCE,
    }));
  }
}
