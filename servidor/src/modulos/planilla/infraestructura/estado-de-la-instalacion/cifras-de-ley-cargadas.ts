import { and, inArray, sql } from 'drizzle-orm';
import { bd } from '../../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../../core/compartido/infraestructura/ejecutor-actual.js';
import type { EstadoDeLaInstalacion } from '../../../core/modulos-sistema/definicion-modulo.js';
import { CLAVES_DE_PARAMETROS } from '../../dominio/parametros-legales.js';
import { parametrosLegales } from '../persistencia/parametros-legales.tablas.js';

/**
 * Para la guía de alta de soporte: si cada cifra de ley tiene ya un valor vigente al día de hoy en Guatemala (no el de la base, que va en UTC); solo cuentan las claves conocidas. Las cifras son de toda la
 * instalación (todos las leen); solo se responde sí o no.
 */
export async function estadoDeLasCifrasDeLey(): Promise<readonly EstadoDeLaInstalacion[]> {
  const [fila] = await ejecutorActual(bd)
    .select({ vigentes: sql<number>`count(distinct ${parametrosLegales.clave})::int` })
    .from(parametrosLegales)
    .where(
      and(
        inArray(parametrosLegales.clave, [...CLAVES_DE_PARAMETROS]),
        sql`${parametrosLegales.vigenteDesde} <= (now() at time zone 'America/Guatemala')::date`,
      ),
    );
  return [
    {
      clave: 'planilla.cifras_vigentes',
      descripcion: 'Las cifras de ley vigentes de Planilla están cargadas',
      tipo: 'pendiente',
      lista: (fila?.vigentes ?? 0) >= CLAVES_DE_PARAMETROS.length,
    },
  ];
}
