import { and, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnulacionDeDeterioro,
  DeterioroGuardado,
  RepositorioDeDeterioros,
} from '../../aplicacion/puertos/repositorio-de-deterioros.js';
import {
  aCentavosEnteros,
  aDiezmilesimas,
  aMillonesimas,
  deCentavosEnteros,
  deDiezmilesimas,
  deMillonesimas,
} from '../../dominio/decimales.js';
import { articulos } from './articulos.tablas.js';
import { deterioros } from './deterioros.tablas.js';

function aDeterioro(fila: typeof deterioros.$inferSelect): DeterioroGuardado {
  return {
    id: fila.id,
    numero: fila.numero,
    fecha: fila.fecha,
    articuloId: fila.articuloId,
    clase: fila.clase,
    montoCentavos: aCentavosEnteros(fila.monto),
    cantidadEvaluada: aDiezmilesimas(fila.cantidadEvaluada),
    vnrUnitario: aMillonesimas(fila.valorNetoRealizableUnitario),
    motivo: fila.motivo,
    estado: fila.estado,
  };
}

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeDeteriorosDrizzle implements RepositorioDeDeterioros {
  async bloquearElArticulo(articuloId: string): Promise<void> {
    const clave = `inventarios.deterioro_del_articulo:${articuloId}`;
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(hashtextextended(${clave}, 0))`);
  }

  async articulo(articuloId: string) {
    const [fila] = await transaccionEnCurso()
      .select({ id: articulos.id, nombre: articulos.nombre, activo: articulos.activo })
      .from(articulos)
      .where(eq(articulos.id, articuloId));
    return fila ?? null;
  }

  /** El saldo del último movimiento vigente del artículo hasta el día `fecha`, de toda la empresa. */
  async valorDelKardexAl(articuloId: string, fecha: string): Promise<bigint> {
    const { rows } = await transaccionEnCurso().execute<{ saldo_valor: string }>(sql`
      select m.saldo_valor
      from inventarios.movimientos m
      where m.vigente and m.articulo_id = ${articuloId} and m.fecha <= ${fecha}::date
      order by m.fecha desc, m.orden_del_dia desc, m.secuencia desc
      limit 1`);
    return rows[0] ? aCentavosEnteros(rows[0].saldo_valor) : 0n;
  }

  async estimacionVigente(articuloId: string): Promise<bigint> {
    const { rows } = await transaccionEnCurso().execute<{ estimacion: string }>(sql`
      select coalesce(sum(case when clase = 'deterioro' then monto else -monto end), 0) as estimacion
      from inventarios.deterioros
      where articulo_id = ${articuloId} and estado = 'vigente'`);
    return aCentavosEnteros(rows[0]!.estimacion);
  }

  async agregar(deterioro: DeterioroGuardado): Promise<void> {
    await transaccionEnCurso()
      .insert(deterioros)
      .values({
        id: deterioro.id,
        empresaId: deLaTransaccion.empresa(),
        numero: deterioro.numero,
        fecha: deterioro.fecha,
        articuloId: deterioro.articuloId,
        clase: deterioro.clase,
        monto: deCentavosEnteros(deterioro.montoCentavos),
        cantidadEvaluada: deDiezmilesimas(deterioro.cantidadEvaluada),
        valorNetoRealizableUnitario: deMillonesimas(deterioro.vnrUnitario),
        motivo: deterioro.motivo,
        estado: deterioro.estado,
      });
  }

  async buscar(id: string, bloqueo?: 'exclusivo'): Promise<DeterioroGuardado | null> {
    const consulta = transaccionEnCurso().select().from(deterioros).where(eq(deterioros.id, id));
    const [fila] = await (bloqueo ? consulta.for('update') : consulta);
    return fila ? aDeterioro(fila) : null;
  }

  async anular(id: string, anulacion: AnulacionDeDeterioro): Promise<void> {
    await transaccionEnCurso()
      .update(deterioros)
      .set({
        estado: 'anulado',
        anuladoEn: anulacion.ahora,
        anuladoPor: anulacion.usuarioId,
        motivoDeAnulacion: anulacion.motivo,
      })
      .where(and(eq(deterioros.id, id), eq(deterioros.estado, 'vigente')));
  }
}
