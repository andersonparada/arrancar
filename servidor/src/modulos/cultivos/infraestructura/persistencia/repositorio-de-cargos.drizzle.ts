import { and, eq, isNull, sql, sum } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { bloquearCargosDelMes } from './candado-de-cargos-del-mes.js';
import type { ModoDeCandadoDelMes, RepositorioDeCargos } from '../../aplicacion/puertos/cargos-de-depreciacion.js';
import type { CargoDeDepreciacion, CargoId } from '../../dominio/cargo-de-depreciacion.js';
import { mapeadorDeCargo } from './cargo.mapeador.js';
import { cargosPorDepreciacion as cargos } from './cargos-por-depreciacion.tablas.js';

/** La tabla tiene seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDeCargosDrizzle implements RepositorioDeCargos {
  async buscarBloqueando(id: CargoId): Promise<CargoDeDepreciacion | null> {
    const [fila] = await transaccionEnCurso().select().from(cargos).where(eq(cargos.id, id.valor)).for('update');
    return fila ? mapeadorDeCargo.aEntidad(fila) : null;
  }

  async agregar(cargo: CargoDeDepreciacion): Promise<void> {
    await transaccionEnCurso().insert(cargos).values(mapeadorDeCargo.aFila(cargo));
  }

  /** Solo la anulación cambia: la fecha contable, el motivo y quién y cuándo (que pone la transacción). */
  async guardarAnulacion(cargo: CargoDeDepreciacion): Promise<void> {
    const { id, estado, anulacion } = cargo.instantanea();
    await transaccionEnCurso()
      .update(cargos)
      .set({
        estado,
        fechaDeAnulacion: anulacion?.fecha ?? null,
        motivoDeAnulacion: anulacion?.motivo ?? null,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(cargos.id, id.valor));
  }

  async bloquearMes(mes: string, modo: ModoDeCandadoDelMes): Promise<void> {
    await bloquearCargosDelMes({ mes, modo });
  }

  async bloquearActivo(activoFijoId: string): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`cultivos.depreciacion:${activoFijoId}`}, 0))`,
    );
  }

  async cargadoVigente(entrada: { activoFijoId: string; mes: string }): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: sum(cargos.monto) })
      .from(cargos)
      .where(
        and(eq(cargos.activoFijoId, entrada.activoFijoId), eq(cargos.mes, entrada.mes), eq(cargos.estado, 'vigente')),
      );
    return aCentavos(fila?.total ?? '0');
  }

  async existeVigente(entrada: { activoFijoId: string; mes: string; cicloId: string | null }): Promise<boolean> {
    const destino = entrada.cicloId === null ? isNull(cargos.cicloId) : eq(cargos.cicloId, entrada.cicloId);
    const [fila] = await transaccionEnCurso()
      .select({ id: cargos.id })
      .from(cargos)
      .where(
        and(
          eq(cargos.activoFijoId, entrada.activoFijoId),
          eq(cargos.mes, entrada.mes),
          eq(cargos.estado, 'vigente'),
          destino,
        ),
      );
    return fila !== undefined;
  }
}
