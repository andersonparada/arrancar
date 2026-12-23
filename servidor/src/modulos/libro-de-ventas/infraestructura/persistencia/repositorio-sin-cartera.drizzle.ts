import { and, eq } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PendienteSinCartera } from '../../../core/contratos/libro-de-ventas.contratos.js';
import type { BajaSinCarteraNueva, RepositorioSinCartera } from '../../aplicacion/puertos/puertos-sin-cartera.js';
import { saldoPendienteSinCartera } from '../../dominio/liquidacion/liquidacion-de-anulacion.js';
import { impedimentoParaLaCartera, pendientesDe } from '../../dominio/liquidacion/saldo-sin-cartera.js';
import { bajasSinCartera } from './bajas-sin-cartera.tablas.js';
import { documentos } from './documentos.tablas.js';
import { marcarLasRetencionesDescontadas } from './retenciones-sin-cartera.sql.js';
import {
  componentesDelSaldoAFavor,
  componentesDelDocumento,
  componentesPorCobrar,
  documentosCandidatos,
  type FilaSinCartera,
} from './saldos-sin-cartera.drizzle.js';

function pendientesDeLaFila(fila: FilaSinCartera): PendienteSinCartera[] {
  const saldos = { porCobrar: componentesPorCobrar(fila), aFavor: componentesDelSaldoAFavor(fila) };
  return pendientesDe(saldos).map(({ clase, saldo }) => ({
    documentoId: fila.id,
    clase,
    tipo: fila.tipo,
    serie: fila.serie,
    numero: fila.numero,
    clienteId: fila.clienteId,
    clienteNombre: fila.clienteNombre,
    fechaEmision: fila.fechaEmision,
    totalCentavos: aCentavos(fila.total),
    saldoCentavos: saldo,
    impedimento: impedimentoParaLaCartera({ ...fila, saldoCentavos: saldo }),
  }));
}

/** Lo pendiente fuera de la cartera en PostgreSQL; RLS limita todo a la empresa de la transacción. */
export class RepositorioSinCarteraDrizzle implements RepositorioSinCartera {
  async pendientes(documentoId?: string): Promise<PendienteSinCartera[]> {
    const filas = await documentosCandidatos(documentoId);
    return filas.flatMap(pendientesDeLaFila);
  }

  async bloquear(documentoId: string): Promise<void> {
    await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(eq(documentos.id, documentoId))
      .for('update');
  }

  async saldoTrasElIngreso(documentoId: string): Promise<number | null> {
    const [ingreso] = await transaccionEnCurso()
      .select({ id: bajasSinCartera.id })
      .from(bajasSinCartera)
      .where(
        and(
          eq(bajasSinCartera.documentoId, documentoId),
          eq(bajasSinCartera.clase, 'por_cobrar_sin_cartera'),
          eq(bajasSinCartera.estado, 'vigente'),
        ),
      )
      .limit(1);
    if (!ingreso) return null;
    return saldoPendienteSinCartera(await componentesDelDocumento(documentoId));
  }

  async darDeBaja({ montoCentavos, ...baja }: BajaSinCarteraNueva): Promise<void> {
    const { empresaId } = contextoEnCurso();
    const esElPrimerIngreso =
      baja.clase === 'por_cobrar_sin_cartera' && (await this.saldoTrasElIngreso(baja.documentoId)) === null;
    const [fila] = await transaccionEnCurso()
      .insert(bajasSinCartera)
      .values({ ...baja, empresaId, forma: 'ingreso_a_cartera', monto: deCentavos(montoCentavos) })
      .returning({ id: bajasSinCartera.id });
    if (esElPrimerIngreso) await marcarLasRetencionesDescontadas(baja.documentoId, fila!.id);
    await transaccionEnCurso()
      .update(documentos)
      .set({ destino: 'cuentas-por-cobrar', actualizadoEn: new Date() })
      .where(eq(documentos.id, baja.documentoId));
  }
}
