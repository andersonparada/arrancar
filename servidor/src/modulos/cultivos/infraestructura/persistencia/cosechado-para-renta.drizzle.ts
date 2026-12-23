import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CosechadoParaRenta } from '../../aplicacion/puertos/renta-en-especie.js';
import type { CosechaDelDia } from '../../dominio/cosechas-por-contrato.js';

/** Lee lo cosechado con funciones `security definer` limitadas a la empresa activa (sin el alcance de bodegas). */
export class CosechadoParaRentaDrizzle implements CosechadoParaRenta {
  async hayCosechas(cicloId: string): Promise<boolean> {
    const resultado = await transaccionEnCurso().execute(
      sql`select cultivos.ciclo_con_cosechas(${cicloId}::uuid) as hay`,
    );
    return (resultado.rows[0] as { hay: boolean } | undefined)?.hay === true;
  }

  async porFecha(entrada: { cicloId: string; articuloId: string }): Promise<CosechaDelDia[]> {
    const resultado = await transaccionEnCurso().execute(
      sql`select fecha::text as fecha, parcela_id::text as "parcelaId", cantidad::text as cantidad
            from cultivos.cosechado_del_articulo_por_parcela(${entrada.cicloId}::uuid, ${entrada.articuloId}::uuid)`,
    );
    return (resultado.rows as unknown as CosechaDelDia[]).map(({ fecha, parcelaId, cantidad }) => ({
      fecha: fecha.slice(0, 10),
      parcelaId,
      cantidad,
    }));
  }
}
