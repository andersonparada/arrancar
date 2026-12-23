import { and, asc, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type {
  ConsultasDeCargaInicial,
  RegistroDeCarga,
  RenglonDeRevisionDeSaldos,
  ResumenDeCargaInicial,
} from '../../aplicacion/puertos/carga-inicial.js';
import type { CostoAnterior, TipoDeCostoAnterior } from '../../dominio/costos-antes-del-inicio.js';
import { ciclos } from './ciclos.tablas.js';
import { plantaciones } from './plantaciones.tablas.js';
import { revisionDeSaldosSql, type FilaDeRevision } from './revision-de-saldos.sql.js';

/** La revisión nombra hasta 100 registros por aviso y cuenta el resto con el resumen de la empresa. */
const LIMITE = 100;

const entero = (valor: number | undefined): number => Number(valor ?? 0);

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

  async resumenDeLaEmpresa(antesDe: string): Promise<ResumenDeCargaInicial> {
    const resultado = await transaccionEnCurso().execute<{
      ciclos_sin_saldo: number;
      plantaciones_sin_activo: number;
      ciclos_con_saldo: number;
      localidades: number;
    }>(sql`select * from cultivos.resumen_de_carga_inicial(${antesDe}::date)`);
    const fila = resultado.rows[0];
    return {
      ciclosSinSaldo: entero(fila?.ciclos_sin_saldo),
      plantacionesSinActivo: entero(fila?.plantaciones_sin_activo),
      ciclosConSaldo: entero(fila?.ciclos_con_saldo),
      localidades: entero(fila?.localidades),
    };
  }

  async localidadesQueVe(): Promise<number> {
    const [fila] = await transaccionEnCurso().select({ cantidad: count() }).from(localidades);
    return fila?.cantidad ?? 0;
  }

  async costosAntesDe(fecha: string): Promise<CostoAnterior[]> {
    const resultado = await transaccionEnCurso().execute<{ tipo: string; cantidad: number; primera: string }>(
      sql`select tipo, cantidad, primera::text as primera from cultivos.costos_antes_de(${fecha}::date)`,
    );
    return resultado.rows.map(({ tipo, cantidad, primera }) => ({
      tipo: tipo as TipoDeCostoAnterior,
      cantidad: Number(cantidad),
      primera,
    }));
  }

  async revisionDeSaldosIniciales(fechaDeInicio: string): Promise<RenglonDeRevisionDeSaldos[]> {
    const resultado = await transaccionEnCurso().execute<FilaDeRevision>(revisionDeSaldosSql(fechaDeInicio, LIMITE));
    return resultado.rows.map(({ hallazgo, registro_id, nombre, cantidad, corte, total }) => ({
      ...{ hallazgo, registroId: registro_id, nombre, cantidad, corte },
      total: Number(total),
    }));
  }

  async ciclosConCorteDesde(fecha: string): Promise<number> {
    const resultado = await transaccionEnCurso().execute<{ cantidad: number }>(
      sql`select cultivos.ciclos_con_corte_desde(${fecha}::date) as cantidad`,
    );
    return Number(resultado.rows[0]?.cantidad ?? 0);
  }
}
