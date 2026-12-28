import { desc, eq, sql } from 'drizzle-orm';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ResumenDelDiaDto } from '../../aplicacion/dto/registro-diario.dto.js';
import type { RepositorioRegistrosDiarios } from '../../aplicacion/puertos/repositorio-registros-diarios.js';
import { RegistroDiario } from '../../dominio/registro-diario.js';
import { registrosDiarios as tabla } from './registros-diarios.tablas.js';

type Fila = typeof tabla.$inferSelect;

function aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila) {
  return RegistroDiario.reconstruir({
    ...campos,
    id: Identificador.desde(id),
    empresaId: Identificador.desde(empresaId),
  });
}

/** Las muertes del día: las anotadas en el día y las que fueron a una baja con causa. */
const MUERTES_Y_DESCARTES = ['muerte', 'descarte'] as const;

export class RepositorioRegistrosDiariosDrizzle implements RepositorioRegistrosDiarios {
  async agregar(registro: RegistroDiario): Promise<boolean> {
    const { id, empresaId, ...datos } = registro.instantanea();
    const filas = await transaccionEnCurso()
      .insert(tabla)
      .values({ ...datos, id: id.valor, empresaId: empresaId.valor })
      .onConflictDoNothing({ target: [tabla.empresaId, tabla.claveDeCaptura] })
      .returning({ id: tabla.id });
    return filas.length > 0;
  }

  async buscar(registroId: string): Promise<RegistroDiario | null> {
    const [fila] = await transaccionEnCurso().select().from(tabla).where(eq(tabla.id, registroId));
    return fila ? aEntidad(fila) : null;
  }

  async porClave(claveDeCaptura: string) {
    const [fila] = await transaccionEnCurso().select().from(tabla).where(eq(tabla.claveDeCaptura, claveDeCaptura));
    return fila ? { registro: aEntidad(fila), registradoPor: fila.creadoPor } : null;
  }

  async delLote(loteId: string): Promise<RegistroDiario[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(eq(tabla.loteId, loteId))
      .orderBy(desc(tabla.fecha), desc(tabla.creadoEn), desc(tabla.id));
    return filas.map(aEntidad);
  }

  async guardarAnulacion(registro: RegistroDiario): Promise<void> {
    const { id, estado, anuladoEn, anuladoPor, motivoDeAnulacion } = registro.instantanea();
    await transaccionEnCurso()
      .update(tabla)
      .set({ estado, anuladoEn, anuladoPor, motivoDeAnulacion })
      .where(eq(tabla.id, id.valor));
  }

  async resumenDelDia(fecha: string): Promise<ResumenDelDiaDto[]> {
    const { rows } = await transaccionEnCurso().execute<ResumenDelDiaDto & Record<string, unknown>>(sql`
      select lote_id as "loteId", sum(huevos)::int as huevos, sum(muertes)::int as muertes,
             sum(alimento)::text as "alimentoKg"
        from (
          select r.lote_id,
                 case when num_nonnulls(r.huevos_buenos, r.huevos_sucios, r.huevos_rotos) > 0
                      then coalesce(r.huevos_buenos, 0) + coalesce(r.huevos_sucios, 0) + coalesce(r.huevos_rotos, 0)
                 end as huevos, 0 as muertes, r.alimento_kg as alimento
            from ganaderia.registros_diarios r
           where r.fecha = ${fecha}::date and r.estado = 'vigente'
          union all
          select m.lote_id, null, m.cabezas, null
            from ganaderia.movimientos_de_lote m
            left join ganaderia.bajas b on b.id = m.baja_id
           where m.fecha = ${fecha}::date and m.estado = 'vigente'
             and (m.tipo in (${enSql(MUERTES_Y_DESCARTES)}) or b.tipo = 'muerte')
        ) dia
       group by lote_id`);
    return rows;
  }
}
