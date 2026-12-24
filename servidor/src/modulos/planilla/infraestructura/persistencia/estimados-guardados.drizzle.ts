import { eq, sql } from 'drizzle-orm';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AsistenciaPorCompletar } from '../../aplicacion/puertos/puertos-de-atencion.js';
import type { EstimadoGuardado, EstimadosGuardados } from '../../aplicacion/puertos/puertos-del-estimado.js';
import { asistenciasGuardadas } from './asistencias-guardadas.drizzle.js';
import { renglonesDelDia } from './tarjetas-del-dia.tablas.js';

const monto = (centavos: number | null) => (centavos === null ? null : deCentavos(centavos));

export class EstimadosGuardadosDrizzle implements EstimadosGuardados {
  asistencias(asistenciaIds: string[]): Promise<AsistenciaPorCompletar[]> {
    return asistenciasGuardadas(asistenciaIds);
  }

  /** Todos los renglones en una sola sentencia. */
  async escribir(estimados: EstimadoGuardado[]): Promise<void> {
    if (estimados.length === 0) return;
    const nuevos = estimados.map((e) => ({
      id: e.id,
      importe: monto(e.importe),
      complemento: monto(e.complemento),
      aparte: monto(e.aparte),
    }));
    await transaccionEnCurso()
      .update(renglonesDelDia)
      .set({
        importeEstimado: sql`nuevo.importe`,
        complementoEstimado: sql`nuevo.complemento`,
        pagoAparteEstimado: sql`nuevo.aparte`,
      })
      .from(
        sql`jsonb_to_recordset(${JSON.stringify(nuevos)}::jsonb)
          as nuevo(id uuid, importe numeric, complemento numeric, aparte numeric)`,
      )
      .where(eq(renglonesDelDia.id, sql`nuevo.id`));
  }
}
