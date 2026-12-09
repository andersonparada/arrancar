import { asc } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OpcionDeReferencia } from '../../../core/intercambio/aplicacion/columnas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import { plantaciones } from './plantaciones.tablas.js';

/** Las localidades que el operador ve, por nombre o código, para los Excel de ciclos y plantaciones. */
export async function opcionesDeLocalidades(): Promise<OpcionDeReferencia[]> {
  return transaccionEnCurso()
    .select({ id: localidades.id, nombre: localidades.nombre, codigo: localidades.codigo })
    .from(localidades)
    .orderBy(asc(localidades.nombre));
}

/** Las parcelas que el operador ve, por nombre o código. */
export async function opcionesDeParcelas(): Promise<OpcionDeReferencia[]> {
  return transaccionEnCurso()
    .select({ id: parcelas.id, nombre: parcelas.nombre, codigo: parcelas.codigo })
    .from(parcelas)
    .orderBy(asc(parcelas.codigo));
}

/** Las plantaciones que el operador ve, por su código. */
export async function opcionesDePlantaciones(): Promise<OpcionDeReferencia[]> {
  const filas = await transaccionEnCurso()
    .select({ id: plantaciones.id, codigo: plantaciones.codigo })
    .from(plantaciones)
    .orderBy(asc(plantaciones.codigo));
  return filas.map(({ id, codigo }) => ({ id, nombre: codigo, codigo }));
}
