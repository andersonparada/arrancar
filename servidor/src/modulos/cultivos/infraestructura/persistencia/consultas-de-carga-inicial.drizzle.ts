import { and, asc, count, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeCargaInicial, RegistroDeCarga } from '../../aplicacion/puertos/carga-inicial.js';
import { ciclos } from './ciclos.tablas.js';
import { plantaciones } from './plantaciones.tablas.js';

/** Se piden 101 para saber si hay más de los 100 que la revisión nombra. */
const LIMITE = 101;

/** Lo que la revisión de la carga inicial y el cuidado de la fecha de inicio leen de los ciclos y las plantaciones. */
export class ConsultasDeCargaInicialDrizzle implements ConsultasDeCargaInicial {
  async ciclosSinSaldoInicial(antesDe: string): Promise<RegistroDeCarga[]> {
    const filas = await transaccionEnCurso()
      .select({ id: ciclos.id, codigo: ciclos.codigo, nombre: ciclos.nombre })
      .from(ciclos)
      .where(
        and(
          inArray(ciclos.estado, ['planificado', 'en_curso']),
          isNull(ciclos.saldoInicialEn),
          sql`coalesce(${ciclos.fechaDeSiembra}, ${ciclos.fechaDeSiembraPlaneada}) < ${antesDe}`,
        ),
      )
      .orderBy(asc(ciclos.codigo))
      .limit(LIMITE);
    return filas.map(({ id, codigo, nombre }) => ({ id, nombre: `${codigo} (${nombre})` }));
  }

  async plantacionesSinActivo(): Promise<RegistroDeCarga[]> {
    const filas = await transaccionEnCurso()
      .select({ id: plantaciones.id, codigo: plantaciones.codigo })
      .from(plantaciones)
      .where(and(eq(plantaciones.estado, 'en_produccion'), isNull(plantaciones.activoFijoId)))
      .orderBy(asc(plantaciones.codigo))
      .limit(LIMITE);
    return filas.map(({ id, codigo }) => ({ id, nombre: codigo }));
  }

  async ciclosConSaldoInicial(): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ cantidad: count() })
      .from(ciclos)
      .where(isNotNull(ciclos.saldoInicialEn));
    return fila?.cantidad ?? 0;
  }

  async ciclosConCorteDesde(fecha: string): Promise<number> {
    const resultado = await transaccionEnCurso().execute<{ cantidad: number }>(
      sql`select cultivos.ciclos_con_corte_desde(${fecha}::date) as cantidad`,
    );
    return Number(resultado.rows[0]?.cantidad ?? 0);
  }
}
