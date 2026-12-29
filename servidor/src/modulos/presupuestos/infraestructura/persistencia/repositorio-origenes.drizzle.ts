import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OrigenesLigados, RepositorioOrigenes } from '../../aplicacion/puertos/repositorio-origenes.js';
import type { Rubro } from '../../dominio/rubro.js';
import { origenesDeRubros } from './origenes.tablas.js';

export class RepositorioOrigenesDrizzle implements RepositorioOrigenes {
  async deRubro(rubroId: string): Promise<OrigenesLigados> {
    const filas = await transaccionEnCurso()
      .select()
      .from(origenesDeRubros)
      .where(eq(origenesDeRubros.rubroId, rubroId));
    return {
      cuentaIds: filas.flatMap((fila) => fila.cuentaId ?? []),
      conceptoIds: filas.flatMap((fila) => fila.conceptoId ?? []),
    };
  }

  async reemplazar(rubro: Rubro, { cuentaIds, conceptoIds }: OrigenesLigados): Promise<void> {
    const { id, empresaId, mide } = rubro.instantanea();
    const base = { empresaId: empresaId.valor, rubroId: id.valor, mide };
    const filas = [
      ...cuentaIds.map((cuentaId) => ({ ...base, cuentaId })),
      ...conceptoIds.map((conceptoId) => ({ ...base, conceptoId })),
    ];
    await transaccionEnCurso().delete(origenesDeRubros).where(eq(origenesDeRubros.rubroId, id.valor));
    if (filas.length > 0) await transaccionEnCurso().insert(origenesDeRubros).values(filas);
  }
}
