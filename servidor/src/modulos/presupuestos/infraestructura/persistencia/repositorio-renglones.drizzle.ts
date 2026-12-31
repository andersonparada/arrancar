import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { and, asc, count, eq, getTableColumns, type SQL } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DatosDelCambio,
  RenglonConVigente,
  RepositorioRenglones,
} from '../../aplicacion/puertos/repositorio-renglones.js';
import type { LineaDeCambio } from '../../dominio/cambios.js';
import type { Renglon } from '../../dominio/renglon.js';
import { cambios } from './cambios.tablas.js';
import { montoVigente } from './montos-de-renglones.sql.js';
import { mapeadorDeRenglon } from './renglon.mapeador.js';
import { renglones } from './renglones.tablas.js';
import { rubros } from './rubros.tablas.js';

async function conVigente(condicion: SQL | undefined): Promise<RenglonConVigente[]> {
  const filas = await transaccionEnCurso()
    .select({ ...getTableColumns(renglones), vigente: montoVigente, mide: rubros.mide, rubroActivo: rubros.activo })
    .from(renglones)
    .innerJoin(rubros, eq(rubros.id, renglones.rubroId))
    .where(condicion)
    .orderBy(asc(renglones.mes), asc(renglones.creadoEn), asc(renglones.id));
  return filas.map(({ vigente, mide, rubroActivo, ...fila }) => ({
    id: fila.id,
    mide,
    rubroActivo,
    vigenteEnCentavos: aCentavos(vigente),
    renglon: mapeadorDeRenglon.aEntidad(fila),
  }));
}

export class RepositorioRenglonesDrizzle implements RepositorioRenglones {
  dePresupuesto(presupuestoId: string): Promise<RenglonConVigente[]> {
    return conVigente(eq(renglones.presupuestoId, presupuestoId));
  }

  async buscar(presupuestoId: string, renglonId: string): Promise<RenglonConVigente | null> {
    const [encontrado] = await conVigente(and(eq(renglones.id, renglonId), eq(renglones.presupuestoId, presupuestoId)));
    return encontrado ?? null;
  }

  async contar(presupuestoId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(renglones)
      .where(eq(renglones.presupuestoId, presupuestoId));
    return fila?.total ?? 0;
  }

  async agregar(nuevos: readonly Renglon[], idempotencia?: DatosDelCambio['idempotencia']): Promise<void> {
    if (nuevos.length === 0) return;
    const marcas = { claveDeIdempotencia: idempotencia?.clave, hashDelContenido: idempotencia?.huella };
    await transaccionEnCurso()
      .insert(renglones)
      .values(nuevos.map((renglon) => ({ ...mapeadorDeRenglon.aFila(renglon), ...marcas })));
  }

  async huellaDeEnvio(clave: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ huella: renglones.hashDelContenido })
      .from(renglones)
      .where(eq(renglones.claveDeIdempotencia, clave))
      .limit(1);
    return fila?.huella ?? null;
  }

  async guardar(renglon: Renglon): Promise<void> {
    // El `id`, la empresa y el presupuesto no se actualizan: la base no le da ese privilegio a la aplicación.
    const { id, empresaId, presupuestoId, ...datos } = mapeadorDeRenglon.aFila(renglon);
    await transaccionEnCurso().update(renglones).set(datos).where(eq(renglones.id, renglon.id.valor));
  }

  async eliminar(renglon: Renglon): Promise<void> {
    await transaccionEnCurso().delete(renglones).where(eq(renglones.id, renglon.id.valor));
  }

  async huellaDeClave(clave: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ huella: cambios.hashDelContenido })
      .from(cambios)
      .where(eq(cambios.claveDeIdempotencia, clave));
    return fila?.huella ?? null;
  }

  async agregarCambios(lineas: readonly LineaDeCambio[], { motivo, idempotencia }: DatosDelCambio): Promise<void> {
    const filas = lineas.map(({ montoCentavos, ...linea }, posicion) => ({
      ...linea,
      monto: deCentavos(montoCentavos),
      motivo,
      // La clave va en una sola línea: en un traslado son dos.
      claveDeIdempotencia: posicion === 0 ? idempotencia?.clave : null,
      hashDelContenido: posicion === 0 ? idempotencia?.huella : null,
      empresaId: deLaTransaccion.empresa(),
    }));
    await transaccionEnCurso().insert(cambios).values(filas);
  }
}
