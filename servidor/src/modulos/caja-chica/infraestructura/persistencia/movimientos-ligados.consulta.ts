import { and, eq, isNull, sql, type AnyColumn } from 'drizzle-orm';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CambioLigado, MovimientoDeUnFondo, ReposicionLigada } from '../../dominio/fondos-que-ligan.js';
import { cambiosDeMonto } from './cambios-de-monto.tablas.js';
import { ConsultasDeFondosDrizzle } from './consultas-de-fondos.drizzle.js';
import { fondos } from './fondos.tablas.js';
import { reposiciones } from './reposiciones.tablas.js';
import { cambiosVigentesDe, usosDe } from './usos-de-fondos.drizzle.js';

/** Un solo parámetro con todos los ids: uno por movimiento no cabe en el protocolo pasados los 65,535. */
const esUnoDe = (columna: AnyColumn, ids: readonly string[]) => sql`${columna} = any(${sql.param([...ids])}::uuid[])`;

/** Los que siguen en pie: de lo anulado y lo revertido no se dice nada. */
function vivos(ids: readonly string[]) {
  return transaccionEnCurso()
    .select({ id: movimientos.id, conciliacionId: movimientos.conciliacionId })
    .from(movimientos)
    .where(and(esUnoDe(movimientos.id, ids), isNull(movimientos.anuladoEn), isNull(movimientos.revertidoEn)));
}

/** Los cambios de monto y las reposiciones de esos movimientos que el usuario ve (RLS: solo sus fondos). */
async function documentosVisibles(ids: readonly string[]) {
  const transaccion = transaccionEnCurso();
  const cambios = await transaccion
    .select({ fila: cambiosDeMonto, estadoDelFondo: fondos.estado })
    .from(cambiosDeMonto)
    .innerJoin(fondos, eq(fondos.id, cambiosDeMonto.fondoId))
    .where(esUnoDe(cambiosDeMonto.movimientoId, ids));
  const repuestas = await transaccion
    .select({ fila: reposiciones, estadoDelFondo: fondos.estado })
    .from(reposiciones)
    .innerJoin(fondos, eq(fondos.id, reposiciones.fondoId))
    .where(esUnoDe(reposiciones.movimientoId, ids));
  return { cambios, repuestas };
}

type Visibles = Awaited<ReturnType<typeof documentosVisibles>>;

async function cifrasDeLosFondos(ids: readonly string[]) {
  const [cifras, usos, vigentes] = await Promise.all([
    new ConsultasDeFondosDrizzle().datosDeLectura(ids),
    usosDe(ids),
    cambiosVigentesDe(ids),
  ]);
  return { cifras, usos, vigentes };
}

async function documentosPorMovimiento({ cambios, repuestas }: Visibles) {
  const ids = [...new Set([...cambios, ...repuestas].map(({ fila }) => fila.fondoId))];
  const { cifras, usos, vigentes } = await cifrasDeLosFondos(ids);
  const comun = (fondoId: string, monto: string, estadoDelFondo: string) => ({
    montoCentavos: aCentavos(monto),
    fondoCerrado: estadoDelFondo === 'cerrado',
    cifras: cifras.get(fondoId)!,
  });
  const deCambios = cambios.map(({ fila, estadoDelFondo }): [string, CambioLigado] => [
    fila.movimientoId!,
    {
      clase: 'cambio',
      tipo: fila.tipo,
      anulado: fila.estado === 'anulado',
      uso: usos.get(fila.fondoId)!,
      otrosCambios: (vigentes.get(fila.fondoId) ?? 0) - 1,
      ...comun(fila.fondoId, fila.monto, estadoDelFondo),
    },
  ]);
  const deReposiciones = repuestas.map(({ fila, estadoDelFondo }): [string, ReposicionLigada] => [
    fila.movimientoId!,
    { clase: 'reposicion', anulado: fila.estado === 'anulada', ...comun(fila.fondoId, fila.monto, estadoDelFondo) },
  ]);
  return new Map<string, CambioLigado | ReposicionLigada>([...deCambios, ...deReposiciones]);
}

/** Los movimientos en pie que generó Caja chica, cada uno con su documento si el usuario ve el fondo. */
export async function movimientosDeFondos(ids: readonly string[]): Promise<MovimientoDeUnFondo[]> {
  if (ids.length === 0) return [];
  const enPie = await vivos(ids);
  const documentos = await documentosPorMovimiento(await documentosVisibles(ids));
  return enPie.map(({ id, conciliacionId }) => ({
    movimientoId: id,
    conciliado: conciliacionId !== null,
    documento: documentos.get(id),
  }));
}
