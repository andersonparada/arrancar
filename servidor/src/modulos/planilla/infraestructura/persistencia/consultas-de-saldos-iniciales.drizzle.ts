import { and, asc, desc, eq, getTableColumns, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { deCentavos, aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { BanderasDeSaldo } from '../../dominio/coherencia-de-la-carga.js';
import type {
  RelacionAnteriorAlCorte,
  SaldoInicialDto,
  TotalesDeProvisiones,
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
  antiguedadDesde: relacionesLaborales.antiguedadDesde,
};

/** La relación estaba en curso al día del corte: empezó antes o ese día y terminó después o no ha terminado. */
const vigenteAlCorte = (corte: string) =>
  and(
    lte(relacionesLaborales.fechaDeInicio, corte),
    or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, corte)),
  );

interface FilaDeBanderas extends Record<string, unknown> {
  trabajador_id: string;
  sin_provisiones: boolean;
  sin_aguinaldo_pendiente: boolean;
  sin_bono_14_pendiente: boolean;
  vacaciones_sin_promedio: boolean;
  vacaciones_sobre_el_tope: boolean;
  sin_promedio_de_seis_meses: boolean;
  con_indemnizacion: boolean;
  con_isr: boolean;
  ordinario_dic_en_cero: boolean;
  ordinario_jul_en_cero: boolean;
  provision_aguinaldo_no_cuadra: boolean;
  provision_bono_14_no_cuadra: boolean;
  dias_suspendidos_sin_declarar: boolean;
}

type FilaDeTotales = TotalesDeProvisiones & Record<string, unknown>;

const aBanderas = (fila: FilaDeBanderas): BanderasDeSaldo => ({
  trabajadorId: fila.trabajador_id,
  sinProvisiones: fila.sin_provisiones,
  sinAguinaldoPendiente: fila.sin_aguinaldo_pendiente,
  sinBono14Pendiente: fila.sin_bono_14_pendiente,
  vacacionesSinPromedio: fila.vacaciones_sin_promedio,
  vacacionesSobreElTope: fila.vacaciones_sobre_el_tope,
  sinPromedioDeSeisMeses: fila.sin_promedio_de_seis_meses,
  conIndemnizacion: fila.con_indemnizacion,
  conIsr: fila.con_isr,
  ordinarioDicEnCero: fila.ordinario_dic_en_cero,
  ordinarioJulEnCero: fila.ordinario_jul_en_cero,
  provisionAguinaldoNoCuadra: fila.provision_aguinaldo_no_cuadra,
  provisionBono14NoCuadra: fila.provision_bono_14_no_cuadra,
  diasSuspendidosSinDeclarar: fila.dias_suspendidos_sin_declarar,
});

const dosDecimales = (monto: string): string => deCentavos(aCentavos(monto));

/** Las sumas de la base vienen como numérico; se muestran siempre con dos decimales. */
const conDosDecimales = (fila: TotalesDeProvisiones): TotalesDeProvisiones => ({
  saldos: Number(fila.saldos),
  aguinaldo: dosDecimales(fila.aguinaldo),
  bono14: dosDecimales(fila.bono14),
  vacaciones: dosDecimales(fila.vacaciones),
  indemnizacion: dosDecimales(fila.indemnizacion),
});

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
        antiguedadDesde: relacionesLaborales.antiguedadDesde,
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

  async planillasAprobadasAntesDe(fecha: string): Promise<{ cantidad: number; primera: string } | null> {
    const { rows } = await transaccionEnCurso().execute<{ cantidad: number; primera: string | null }>(
      sql`select cantidad, primera::text from planilla.planillas_aprobadas_antes_de(${fecha}::date)`,
    );
    const { cantidad, primera } = rows[0]!;
    return primera === null ? null : { cantidad, primera };
  }

  async conteoDeLaRevision(corte: string): Promise<{ saldos: number; sinSaldo: number }> {
    const { rows } = await transaccionEnCurso().execute<{ saldos: number; sin_saldo: number }>(
      sql`select * from planilla.contar_saldos_y_faltantes(${corte}::date)`,
    );
    return { saldos: rows[0]!.saldos, sinSaldo: rows[0]!.sin_saldo };
  }

  async banderasDeLaRevision(corte: string, topeDeDias: number): Promise<BanderasDeSaldo[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeBanderas>(
      sql`select * from planilla.coherencia_de_saldos_iniciales(${corte}::date, ${topeDeDias}::numeric)`,
    );
    return rows.map(aBanderas);
  }

  trabajadoresPorId(ids: readonly string[]): Promise<TrabajadorParaSaldo[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return transaccionEnCurso()
      .selectDistinct({ id: trabajadores.id, nombre: terceros.nombreMostrar, codigo: trabajadores.codigo })
      .from(relacionesLaborales)
      .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(inArray(trabajadores.id, [...ids]))
      .orderBy(asc(terceros.nombreMostrar));
  }

  async totalesVisibles(): Promise<TotalesDeProvisiones> {
    const [fila] = await transaccionEnCurso()
      .select({
        saldos: sql<number>`count(*)::integer`,
        aguinaldo: sql<string>`coalesce(sum(${saldosIniciales.provisionAguinaldo}), 0)::text`,
        bono14: sql<string>`coalesce(sum(${saldosIniciales.provisionBono14}), 0)::text`,
        vacaciones: sql<string>`coalesce(sum(${saldosIniciales.provisionVacaciones}), 0)::text`,
        indemnizacion: sql<string>`coalesce(sum(${saldosIniciales.provisionIndemnizacion}), 0)::text`,
      })
      .from(saldosIniciales);
    return conDosDecimales(fila!);
  }

  async totalesDeLaEmpresa(): Promise<TotalesDeProvisiones> {
    const { rows } = await transaccionEnCurso().execute<FilaDeTotales>(
      sql`select saldos, aguinaldo::text, bono_14::text as bono14, vacaciones::text, indemnizacion::text
            from planilla.totales_de_provisiones_iniciales()`,
    );
    return conDosDecimales(rows[0]!);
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
