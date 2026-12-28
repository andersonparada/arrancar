import { and, count, desc, eq, gte, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillasDelGoce } from '../../aplicacion/puertos/puertos-de-anulacion-de-goce.js';
import type { PlanillaQueEstorba } from '../../dominio/vacaciones/pasos-para-anular.js';
import { pagosDeRecibos } from './pagos-de-recibos.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';

const COLUMNAS = {
  id: planillas.id,
  numero: planillas.numero,
  anio: planillas.anio,
  tipo: planillas.tipo,
  estado: planillas.estado,
};
const EN_USO: PlanillaQueEstorba['estado'][] = ['calculada', 'aprobada', 'pagada'];

type Fila = { id: string; numero: number; anio: number; tipo: NonNullable<PlanillaQueEstorba['tipo']>; estado: string };

export class PlanillasDelGoceDrizzle implements PlanillasDelGoce {
  async porId(planillaId: string): Promise<PlanillaQueEstorba | null> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS)
      .from(planillas)
      .where(and(eq(planillas.id, planillaId), inArray(planillas.estado, EN_USO)));
    return fila ? this.conSusPagos(fila) : null;
  }

  async porNumero(numero: number, desde: string, estados: PlanillaQueEstorba['estado'][]) {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS)
      .from(planillas)
      .where(and(eq(planillas.numero, numero), gte(planillas.hasta, desde), inArray(planillas.estado, estados)))
      .orderBy(desc(planillas.desde))
      .limit(1);
    return fila ? this.conSusPagos(fila) : null;
  }

  private async conSusPagos({ id, numero, anio, tipo, estado }: Fila): Promise<PlanillaQueEstorba> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(pagosDeRecibos)
      .innerJoin(recibos, eq(recibos.id, pagosDeRecibos.reciboId))
      .where(and(eq(recibos.planillaId, id), eq(pagosDeRecibos.vigente, true)));
    return { id, numero, anio, tipo, estado: estado as PlanillaQueEstorba['estado'], conPagos: (fila?.total ?? 0) > 0 };
  }
}
