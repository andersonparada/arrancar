import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CosechadoParaRenta } from '../../aplicacion/puertos/renta-en-especie.js';
import type { CosechaDelDia } from '../../dominio/cosechas-por-contrato.js';
import type { RenglonCosechado } from '../../dominio/lo-cosechado.js';

/** Lee lo cosechado con funciones `security definer` limitadas a la empresa activa (sin el alcance de bodegas). */
export class CosechadoParaRentaDrizzle implements CosechadoParaRenta {
  async hayCosechas(cicloId: string): Promise<boolean> {
    const resultado = await transaccionEnCurso().execute(
      sql`select cultivos.ciclo_con_cosechas(${cicloId}::uuid) as hay`,
    );
    return (resultado.rows[0] as { hay: boolean } | undefined)?.hay === true;
  }

  async delArticulo(entrada: { cicloId: string; articuloId: string }): Promise<string | null> {
    const resultado = await transaccionEnCurso().execute(
      sql`select cultivos.cosechado_del_articulo(${entrada.cicloId}::uuid, ${entrada.articuloId}::uuid)::text as total`,
    );
    const fila = resultado.rows[0] as { total: string | null } | undefined;
    return fila?.total ?? null;
  }

  async porFecha(entrada: { cicloId: string; articuloId: string }): Promise<CosechaDelDia[]> {
    const resultado = await transaccionEnCurso().execute(
      sql`select fecha::text as fecha, cantidad::text as cantidad
            from cultivos.cosechado_del_articulo_por_fecha(${entrada.cicloId}::uuid, ${entrada.articuloId}::uuid)`,
    );
    return (resultado.rows as unknown as CosechaDelDia[]).map(({ fecha, cantidad }) => ({
      fecha: fecha.slice(0, 10),
      cantidad,
    }));
  }

  async delCiclo(cicloId: string): Promise<RenglonCosechado[]> {
    const resultado = await transaccionEnCurso().execute(
      sql`select articulo_id as "articuloId", papel, fecha::text as fecha, cantidad::text as cantidad
            from cultivos.renglones_cosechados_del_ciclo(${cicloId}::uuid)`,
    );
    return resultado.rows as unknown as RenglonCosechado[];
  }
}
