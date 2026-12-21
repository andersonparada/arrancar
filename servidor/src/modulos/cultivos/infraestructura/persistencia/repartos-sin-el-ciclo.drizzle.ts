import { and, asc, eq, gte, lte, notExists } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepartosSinElCiclo } from '../../aplicacion/puertos/repartos.js';
import { lineasDeReparto, repartos } from './repartos.tablas.js';

type Pedido = { localidadId: string; cicloId: string; desde: string; hasta: string };

/** Los repartos vigentes de la bolsa cuyas líneas no tocaron a un ciclo (la RLS limita a la empresa y la localidad). */
export class RepartosSinElCicloDrizzle implements RepartosSinElCiclo {
  async mesesSinElCiclo(entrada: Pedido): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ mes: repartos.mes })
      .from(repartos)
      .where(
        and(
          eq(repartos.localidadId, entrada.localidadId),
          eq(repartos.estado, 'vigente'),
          gte(repartos.mes, `${entrada.desde.slice(0, 7)}-01`),
          lte(repartos.mes, entrada.hasta),
          notExists(this.lineasDelCiclo(entrada.cicloId)),
        ),
      )
      .orderBy(asc(repartos.mes));
    return [...new Set(filas.map((fila) => fila.mes))];
  }

  private lineasDelCiclo(cicloId: string) {
    return transaccionEnCurso()
      .select({ id: lineasDeReparto.id })
      .from(lineasDeReparto)
      .where(and(eq(lineasDeReparto.repartoId, repartos.id), eq(lineasDeReparto.cicloId, cicloId)));
  }
}
