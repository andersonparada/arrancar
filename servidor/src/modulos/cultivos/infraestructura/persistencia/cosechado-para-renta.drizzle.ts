import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CosechadoParaRenta } from '../../aplicacion/puertos/renta-en-especie.js';
import type { RenglonCosechado } from '../../dominio/lo-cosechado.js';

/** Lee lo cosechado con una función `security definer` limitada a la empresa activa (sin el alcance de bodegas). */
export class CosechadoParaRentaDrizzle implements CosechadoParaRenta {
  async delCiclo(cicloId: string): Promise<RenglonCosechado[]> {
    const resultado = await transaccionEnCurso().execute(
      sql`select articulo_id as "articuloId", parcela_id::text as "parcelaId", papel, fecha::text as fecha,
                 cantidad::text as cantidad
            from cultivos.renglones_cosechados_del_ciclo(${cicloId}::uuid)`,
    );
    return resultado.rows as unknown as RenglonCosechado[];
  }
}
