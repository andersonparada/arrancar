import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CorteDeLaConciliacionDto } from '../../aplicacion/dto/conciliacion.dto.js';
import { cortesDeTarjeta } from './cortes-de-tarjeta.tablas.js';

/** El corte del emisor que concilia una conciliación de tarjeta; `null` en las demás cuentas. */
export async function corteDeLaConciliacion(corteId: string | null): Promise<CorteDeLaConciliacionDto | null> {
  if (corteId === null) return null;
  const [fila] = await transaccionEnCurso()
    .select({
      id: cortesDeTarjeta.id,
      fechaDeCorte: cortesDeTarjeta.fechaDeCorte,
      fechaLimiteDePago: cortesDeTarjeta.fechaLimiteDePago,
      saldoAlCorte: cortesDeTarjeta.saldoAlCorte,
      pagoMinimo: cortesDeTarjeta.pagoMinimo,
      pagoDeContado: cortesDeTarjeta.pagoDeContado,
    })
    .from(cortesDeTarjeta)
    .where(eq(cortesDeTarjeta.id, corteId));
  return fila ?? null;
}
