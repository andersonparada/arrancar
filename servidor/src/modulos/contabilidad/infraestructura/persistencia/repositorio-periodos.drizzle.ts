import { and, eq } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioPeriodos } from '../../aplicacion/puertos/puertos-de-partidas.js';
import { Periodo, type PropiedadesDePeriodo } from '../../dominio/periodo.js';
import { periodos } from './periodos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): solo se ven y se crean los períodos de la empresa activa. */
export class RepositorioPeriodosDrizzle implements RepositorioPeriodos {
  async bloquearParaEscribir(periodo: PropiedadesDePeriodo): Promise<Periodo> {
    const tx = transaccionEnCurso();
    const { ejercicio, mes, desde, hasta } = periodo;
    await tx
      .insert(periodos)
      .values({ empresaId: contextoEnCurso().empresaId, ejercicio, mes, desde, hasta })
      .onConflictDoNothing();
    const [fila] = await tx
      .select()
      .from(periodos)
      .where(and(eq(periodos.ejercicio, ejercicio), eq(periodos.mes, mes)))
      .for('share');
    return Periodo.reconstruir({
      ejercicio,
      mes,
      desde: fila!.desde,
      hasta: fila!.hasta,
      estado: fila!.estado,
      vecesReabierto: fila!.vecesReabierto,
      definitivoPor: fila!.definitivoPor,
    });
  }
}
