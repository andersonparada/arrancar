import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeReportes,
  CriteriosDeActivos,
  FilaDeActivoParaReporte,
  MovimientoDeActivo,
  TipoDeMovimiento,
} from '../../aplicacion/puertos/consultas-de-reportes.js';
import type { CuotaParaReporte } from '../../dominio/reportes/totales-de-cuotas.js';
import { activosParaReporte } from './activos-de-reporte.drizzle.js';
import { cierres } from './cierres.tablas.js';
import { cuotasParaReporte } from './cuotas-de-reporte.drizzle.js';
import { movimientosParaReporte } from './movimientos-de-reporte.drizzle.js';

/** Las lecturas de los reportes en PostgreSQL; la seguridad por empresa (RLS) limita lo que se ve. */
export class ConsultasDeReportesDrizzle implements ConsultasDeReportes {
  activos(criterios: CriteriosDeActivos): Promise<FilaDeActivoParaReporte[]> {
    return activosParaReporte(criterios);
  }

  cuotas(periodos: { desde: string; hasta: string }, libro?: 'contable' | 'fiscal'): Promise<CuotaParaReporte[]> {
    return cuotasParaReporte(periodos, libro);
  }

  movimientos(periodo: { desde: string; hasta: string }, tipo?: TipoDeMovimiento): Promise<MovimientoDeActivo[]> {
    return movimientosParaReporte(periodo, tipo);
  }

  async regimenDelCierre(periodo: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ regimenIsr: cierres.regimenIsr })
      .from(cierres)
      .where(eq(cierres.periodo, periodo));
    return fila?.regimenIsr ?? null;
  }
}
