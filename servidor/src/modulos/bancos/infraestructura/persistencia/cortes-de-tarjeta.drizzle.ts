import { and, asc, desc, eq, gt, gte, lte, ne } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { CorteDeTarjetaDto } from '../../aplicacion/dto/corte-de-tarjeta.dto.js';
import type { CortesDeTarjeta } from '../../aplicacion/puertos/cortes-de-tarjeta.js';
import { finDelMesDe, inicioDelMesDe, type Periodo } from '../../dominio/conciliacion.js';
import { CorteDeTarjeta } from '../../dominio/corte-de-tarjeta.js';
import { conciliaciones } from './conciliaciones.tablas.js';
import { cortesDeTarjeta } from './cortes-de-tarjeta.tablas.js';

type Fila = typeof cortesDeTarjeta.$inferSelect;

function aEntidad(fila: Fila): CorteDeTarjeta {
  return CorteDeTarjeta.reconstruir({
    id: Identificador.desde<'CorteDeTarjeta'>(fila.id),
    empresaId: Identificador.desde<'Empresa'>(fila.empresaId),
    cuentaBancariaId: fila.cuentaBancariaId,
    fechaDeCorte: fila.fechaDeCorte,
    fechaLimiteDePago: fila.fechaLimiteDePago,
    saldoAlCorte: fila.saldoAlCorte,
    pagoMinimo: fila.pagoMinimo,
    pagoDeContado: fila.pagoDeContado,
    observaciones: fila.observaciones,
    archivoId: fila.archivoId,
  });
}

function aFila(corte: CorteDeTarjeta): typeof cortesDeTarjeta.$inferInsert {
  const { id, empresaId, ...datos } = corte.instantanea();
  return { ...datos, id: id.valor, empresaId: empresaId.valor };
}

const columnasDelDto = {
  id: cortesDeTarjeta.id,
  cuentaBancariaId: cortesDeTarjeta.cuentaBancariaId,
  fechaDeCorte: cortesDeTarjeta.fechaDeCorte,
  fechaLimiteDePago: cortesDeTarjeta.fechaLimiteDePago,
  saldoAlCorte: cortesDeTarjeta.saldoAlCorte,
  pagoMinimo: cortesDeTarjeta.pagoMinimo,
  pagoDeContado: cortesDeTarjeta.pagoDeContado,
  observaciones: cortesDeTarjeta.observaciones,
  conciliacionId: conciliaciones.id,
};

const consultaDeDtos = () =>
  transaccionEnCurso()
    .select(columnasDelDto)
    .from(cortesDeTarjeta)
    .leftJoin(conciliaciones, eq(conciliaciones.corteId, cortesDeTarjeta.id));

/** Los cortes de tarjeta de la empresa; la seguridad por empresa (RLS) limita lo que se ve. */
export class CortesDeTarjetaDrizzle implements CortesDeTarjeta {
  async buscar(id: string): Promise<CorteDeTarjeta | null> {
    const [fila] = await transaccionEnCurso().select().from(cortesDeTarjeta).where(eq(cortesDeTarjeta.id, id));
    return fila ? aEntidad(fila) : null;
  }

  async bloquear(id: string): Promise<CorteDeTarjeta | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(cortesDeTarjeta)
      .where(eq(cortesDeTarjeta.id, id))
      .for('update');
    return fila ? aEntidad(fila) : null;
  }

  async agregar(corte: CorteDeTarjeta): Promise<void> {
    await transaccionEnCurso().insert(cortesDeTarjeta).values(aFila(corte));
  }

  async guardar(corte: CorteDeTarjeta): Promise<void> {
    await transaccionEnCurso().update(cortesDeTarjeta).set(aFila(corte)).where(eq(cortesDeTarjeta.id, corte.id.valor));
  }

  async eliminar(id: string): Promise<void> {
    await transaccionEnCurso().delete(cortesDeTarjeta).where(eq(cortesDeTarjeta.id, id));
  }

  listar(cuentaBancariaId: string): Promise<CorteDeTarjetaDto[]> {
    return consultaDeDtos()
      .where(eq(cortesDeTarjeta.cuentaBancariaId, cuentaBancariaId))
      .orderBy(desc(cortesDeTarjeta.fechaDeCorte));
  }

  async obtener(corteId: string): Promise<CorteDeTarjetaDto> {
    const [fila] = await consultaDeDtos().where(eq(cortesDeTarjeta.id, corteId));
    if (!fila) throw new RecursoNoEncontrado('El corte');
    return fila;
  }

  async hayDelMes(cuentaBancariaId: string, periodo: Periodo, excluirId?: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: cortesDeTarjeta.id })
      .from(cortesDeTarjeta)
      .where(
        and(
          eq(cortesDeTarjeta.cuentaBancariaId, cuentaBancariaId),
          gte(cortesDeTarjeta.fechaDeCorte, inicioDelMesDe(periodo)),
          lte(cortesDeTarjeta.fechaDeCorte, finDelMesDe(periodo)),
          excluirId ? ne(cortesDeTarjeta.id, excluirId) : undefined,
        ),
      )
      .limit(1);
    return fila !== undefined;
  }

  async conciliacionDe(corteId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: conciliaciones.id })
      .from(conciliaciones)
      .where(eq(conciliaciones.corteId, corteId));
    return fila?.id ?? null;
  }

  async siguienteDespuesDe(cuentaBancariaId: string, despuesDe: string | null): Promise<CorteDeTarjetaDto | null> {
    const [fila] = await consultaDeDtos()
      .where(
        and(
          eq(cortesDeTarjeta.cuentaBancariaId, cuentaBancariaId),
          despuesDe ? gt(cortesDeTarjeta.fechaDeCorte, despuesDe) : undefined,
        ),
      )
      .orderBy(asc(cortesDeTarjeta.fechaDeCorte))
      .limit(1);
    return fila ?? null;
  }
}
