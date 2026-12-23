import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ActivadoDeGanado,
  CatalogoSembrado,
  NombresDeGanado,
} from '../../aplicacion/puertos/semillas-de-cultivos.js';
import { mapeadorDeDestino } from './destino.mapeador.js';
import { destinos } from './destinos.tablas.js';
import { mapeadorDeRubro } from './rubro.mapeador.js';
import { rubros } from './rubros.tablas.js';
import { siembrasDeCatalogos } from './siembras-de-catalogos.tablas.js';
import { mapeadorDeTipoDeLabor } from './tipo-de-labor.mapeador.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

type CatalogoConActivo = typeof rubros | typeof tiposDeLabor | typeof destinos;

/**
 * Lo que sigue como se sembró: inactivo, nunca actualizado y creado en la misma transacción que la marca de su
 * catálogo (así no se toca lo que la empresa creó o cambió después).
 */
function sinEditar(tabla: CatalogoConActivo, catalogo: CatalogoSembrado, nombres: readonly string[]): SQL {
  const sembradoEl = sql`(select ${siembrasDeCatalogos.creadoEn} from ${siembrasDeCatalogos}
    where ${siembrasDeCatalogos.catalogo} = ${catalogo})`;
  return and(
    inArray(tabla.nombre, [...nombres]),
    eq(tabla.activo, false),
    eq(tabla.actualizadoEn, tabla.creadoEn),
    eq(tabla.creadoEn, sembradoEl),
  )!;
}

/** Activa los rubros que cumplan la condición (siempre entre los inactivos) y dice cómo estaban. */
async function activarRubros(condicion: SQL): Promise<ActivadoDeGanado[]> {
  const filas = await transaccionEnCurso().update(rubros).set({ activo: true }).where(condicion).returning();
  return filas.map((fila) => ({
    recurso: 'cultivos.rubros',
    registroId: fila.id,
    nombre: fila.nombre,
    anterior: mapeadorDeRubro.aDto({ ...fila, activo: false }),
  }));
}

async function activarDestinos(nombres: readonly string[]): Promise<ActivadoDeGanado[]> {
  const condicion = sinEditar(destinos, 'destinos', nombres);
  const filas = await transaccionEnCurso().update(destinos).set({ activo: true }).where(condicion).returning();
  return filas.map((fila) => ({
    recurso: 'cultivos.destinos',
    registroId: fila.id,
    nombre: fila.nombre,
    anterior: mapeadorDeDestino.aDto({ ...fila, activo: false }),
  }));
}

/** Activa las labores y, con ellas, sus rubros: una labor activa no queda colgada de un rubro inactivo. */
async function activarLabores(nombres: readonly string[]): Promise<ActivadoDeGanado[]> {
  const condicion = sinEditar(tiposDeLabor, 'rubros', nombres);
  const filas = await transaccionEnCurso().update(tiposDeLabor).set({ activo: true }).where(condicion).returning();
  if (filas.length === 0) return [];
  const rubroIds = filas.map(({ rubroId }) => rubroId);
  const susRubros = await activarRubros(and(inArray(rubros.id, rubroIds), eq(rubros.activo, false))!);
  const todos = await transaccionEnCurso().select({ id: rubros.id, nombre: rubros.nombre }).from(rubros);
  const nombreDeRubro = new Map(todos.map(({ id, nombre }) => [id, nombre]));
  const labores: ActivadoDeGanado[] = filas.map((fila) => ({
    recurso: 'cultivos.tipos-de-labor',
    registroId: fila.id,
    nombre: fila.nombre,
    anterior: mapeadorDeTipoDeLabor.aDto({
      ...fila,
      activo: false,
      rubroNombre: nombreDeRubro.get(fila.rubroId) ?? null,
    }),
  }));
  return [...susRubros, ...labores];
}

/** Activa lo de ganado que nadie ha editado y devuelve cada registro tocado, para dejar su rastro. */
export async function activarLoDeGanado(nombres: NombresDeGanado): Promise<ActivadoDeGanado[]> {
  const deRubros = await activarRubros(sinEditar(rubros, 'rubros', nombres.rubros));
  const deLabores = await activarLabores(nombres.tiposDeLabor);
  return [...deRubros, ...deLabores, ...(await activarDestinos(nombres.destinos))];
}
