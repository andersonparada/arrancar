import { and, asc, desc, eq, getTableColumns, gte, isNull, lte, or, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  RelacionAnteriorAlCorte,
  SaldoInicialDto,
  TrabajadorParaSaldo,
} from '../../aplicacion/dto/saldo-inicial.dto.js';
import type { ConsultasDeSaldosIniciales } from '../../aplicacion/puertos/puertos-de-saldos-iniciales.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { mapeadorDeSaldoInicial } from './saldo-inicial.mapeador.js';
import { saldosIniciales } from './saldos-iniciales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const columnas = {
  ...getTableColumns(saldosIniciales),
  trabajadorNombre: terceros.nombreMostrar,
  trabajadorCodigo: trabajadores.codigo,
  fechaDeInicioDeLaRelacion: relacionesLaborales.fechaDeInicio,
};

/** La relación estaba en curso al día del corte: empezó antes o ese día y terminó después o no ha terminado. */
const vigenteAlCorte = (corte: string) =>
  and(
    lte(relacionesLaborales.fechaDeInicio, corte),
    or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, corte)),
  );

/** Lee con todos los montos: quien entrega el resultado al usuario ya exigió `planilla.montos.ver`. */
export class ConsultasDeSaldosInicialesDrizzle implements ConsultasDeSaldosIniciales {
  async listar(): Promise<SaldoInicialDto[]> {
    const filas = await this.consulta().orderBy(asc(terceros.nombreMostrar), asc(trabajadores.codigo));
    return filas.map(mapeadorDeSaldoInicial.aDto);
  }

  async obtener(saldoId: string): Promise<SaldoInicialDto> {
    const [fila] = await this.consulta().where(eq(saldosIniciales.id, saldoId));
    if (!fila) throw new RecursoNoEncontrado('El saldo inicial');
    return mapeadorDeSaldoInicial.aDto(fila);
  }

  trabajadoresAlCorte(corte: string): Promise<TrabajadorParaSaldo[]> {
    return transaccionEnCurso()
      .selectDistinct({ id: trabajadores.id, nombre: terceros.nombreMostrar, codigo: trabajadores.codigo })
      .from(relacionesLaborales)
      .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(vigenteAlCorte(corte))
      .orderBy(asc(terceros.nombreMostrar));
  }

  async relacionAnteriorAlCorte(trabajadorId: string, corte: string): Promise<RelacionAnteriorAlCorte | null> {
    await exigirQueExista(trabajadores, trabajadorId, 'El trabajador');
    const [fila] = await transaccionEnCurso()
      .select({
        relacionId: relacionesLaborales.id,
        localidadId: relacionesLaborales.localidadId,
        grupoDePagoId: relacionesLaborales.grupoDePagoId,
      })
      .from(relacionesLaborales)
      .where(and(eq(relacionesLaborales.trabajadorId, trabajadorId), vigenteAlCorte(corte)))
      .orderBy(desc(relacionesLaborales.fechaDeInicio))
      .limit(1);
    return fila ?? null;
  }

  trabajadoresSinSaldo(corte: string): Promise<TrabajadorParaSaldo[]> {
    return transaccionEnCurso()
      .select({ id: trabajadores.id, nombre: terceros.nombreMostrar, codigo: trabajadores.codigo })
      .from(relacionesLaborales)
      .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .leftJoin(saldosIniciales, eq(saldosIniciales.relacionId, relacionesLaborales.id))
      .where(and(vigenteAlCorte(corte), isNull(saldosIniciales.id)))
      .orderBy(asc(terceros.nombreMostrar));
  }

  /** Cuenta con funciones de la base que ven toda la empresa y no devuelven más que números. */
  async saldosConRelacionDesde(fecha: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ n: number }>(
      sql`select planilla.contar_saldos_iniciales_desde(${fecha}::date) as n`,
    );
    return rows[0]!.n;
  }

  async conteoDeLaRevision(corte: string): Promise<{ saldos: number; sinSaldo: number }> {
    const { rows } = await transaccionEnCurso().execute<{ saldos: number; sin_saldo: number }>(
      sql`select * from planilla.contar_saldos_y_faltantes(${corte}::date)`,
    );
    return { saldos: rows[0]!.saldos, sinSaldo: rows[0]!.sin_saldo };
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(saldosIniciales)
      .innerJoin(trabajadores, eq(trabajadores.id, saldosIniciales.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .innerJoin(relacionesLaborales, eq(relacionesLaborales.id, saldosIniciales.relacionId));
  }
}
