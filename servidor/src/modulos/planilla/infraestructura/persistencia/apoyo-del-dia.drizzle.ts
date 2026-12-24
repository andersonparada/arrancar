import { and, asc, eq, ilike, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { CuadrillaParaElDia } from '../../aplicacion/dto/dia-de-cuadrilla.dto.js';
import { condiciones } from './condiciones.tablas.js';
import { conSuRelacion, vigenteEnLaFecha } from './condiciones-de-la-fecha.sql.js';
import { cuadrillas } from './cuadrillas.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const TOPE = 10;

export function cuadrillasParaElDia(): Promise<CuadrillaParaElDia[]> {
  const c = cuadrillas;
  return transaccionEnCurso()
    .select({
      id: c.id,
      nombre: c.nombre,
      localidadId: localidades.id,
      localidadNombre: localidades.nombre,
      departamentoCodigo: localidades.departamentoCodigo,
      municipioCodigo: localidades.municipioCodigo,
    })
    .from(c)
    .innerJoin(localidades, eq(localidades.id, c.localidadId))
    .where(and(eq(c.clase, 'propia'), eq(c.estado, 'abierta')))
    .orderBy(asc(c.nombre));
}

export async function contratadosQueCoinciden(buscar: string, fecha: string): Promise<string[]> {
  const patron = `%${buscar.replace(/[%_\\]/g, '\\$&')}%`;
  const filas = await transaccionEnCurso()
    .select({ id: trabajadores.id })
    .from(condiciones)
    .innerJoin(relacionesLaborales, conSuRelacion)
    .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .where(and(vigenteEnLaFecha(fecha), or(ilike(terceros.nombreMostrar, patron), ilike(trabajadores.codigo, patron))))
    .orderBy(asc(terceros.nombreMostrar))
    .limit(TOPE);
  return filas.map(({ id }) => id);
}
