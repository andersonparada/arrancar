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

  trabajadores(): Promise<TrabajadorParaSaldo[]> {
    return transaccionEnCurso()
      .select({ id: trabajadores.id, nombre: terceros.nombreMostrar, codigo: trabajadores.codigo })
      .from(trabajadores)
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(eq(trabajadores.activo, true))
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

  async saldosConRelacionDesde(fecha: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ cantidad: sql<number>`count(*)::int` })
      .from(saldosIniciales)
      .innerJoin(relacionesLaborales, eq(relacionesLaborales.id, saldosIniciales.relacionId))
      .where(gte(relacionesLaborales.fechaDeInicio, fecha));
    return fila?.cantidad ?? 0;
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
