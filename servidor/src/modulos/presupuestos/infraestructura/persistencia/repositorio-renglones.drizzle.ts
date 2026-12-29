import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { asc, eq, getTableColumns } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RenglonConVigente, RepositorioRenglones } from '../../aplicacion/puertos/repositorio-renglones.js';
import type { LineaDeCambio } from '../../dominio/cambios.js';
import type { Renglon } from '../../dominio/renglon.js';
import { cambios } from './cambios.tablas.js';
import { montoVigente } from './montos-de-renglones.sql.js';
import { mapeadorDeRenglon } from './renglon.mapeador.js';
import { renglones } from './renglones.tablas.js';
import { rubros } from './rubros.tablas.js';

export class RepositorioRenglonesDrizzle implements RepositorioRenglones {
  async dePresupuesto(presupuestoId: string): Promise<RenglonConVigente[]> {
    const filas = await transaccionEnCurso()
      .select({ ...getTableColumns(renglones), vigente: montoVigente, mide: rubros.mide, rubroActivo: rubros.activo })
      .from(renglones)
      .innerJoin(rubros, eq(rubros.id, renglones.rubroId))
      .where(eq(renglones.presupuestoId, presupuestoId))
      .orderBy(asc(renglones.mes), asc(renglones.creadoEn), asc(renglones.id));
    return filas.map(({ vigente, mide, rubroActivo, ...fila }) => ({
      id: fila.id,
      mide,
      rubroActivo,
      vigenteEnCentavos: aCentavos(vigente),
      renglon: mapeadorDeRenglon.aEntidad(fila),
    }));
  }

  async agregar(nuevos: readonly Renglon[]): Promise<void> {
    if (nuevos.length === 0) return;
    await transaccionEnCurso().insert(renglones).values(nuevos.map(mapeadorDeRenglon.aFila));
  }

  async guardar(renglon: Renglon): Promise<void> {
    // El `id`, la empresa y el presupuesto no se actualizan: la base no le da ese privilegio a la aplicación.
    const { id, empresaId, presupuestoId, ...datos } = mapeadorDeRenglon.aFila(renglon);
    await transaccionEnCurso().update(renglones).set(datos).where(eq(renglones.id, renglon.id.valor));
  }

  async eliminar(renglon: Renglon): Promise<void> {
    await transaccionEnCurso().delete(renglones).where(eq(renglones.id, renglon.id.valor));
  }

  async agregarCambios(lineas: readonly LineaDeCambio[], motivo: string | null): Promise<void> {
    const filas = lineas.map(({ montoCentavos, ...linea }) => ({
      ...linea,
      monto: deCentavos(montoCentavos),
      motivo,
      empresaId: deLaTransaccion.empresa(),
    }));
    await transaccionEnCurso().insert(cambios).values(filas);
  }
}
