import { and, asc, desc, eq, getTableColumns, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { municipios } from '../../../core/geografia/infraestructura/persistencia/geografia.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { CondicionDto, RelacionDto, TrabajadorDto } from '../../aplicacion/dto/trabajador.dto.js';
import type {
  CondicionDelPuesto,
  ConsultasDeTrabajadores,
  FiltroDeTrabajadores,
  PersonaParaDuplicados,
} from '../../aplicacion/puertos/consultas-de-trabajadores.js';
import type { TipoDePago } from '../../dominio/datos-de-puesto.js';
import { condicionesConConceptos } from './condiciones-con-conceptos.drizzle.js';
import { condiciones } from './condiciones.tablas.js';
import { derivadosDeRelaciones } from './derivados-de-relaciones.drizzle.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { relacionDto, trabajadorDto } from './trabajadores.dtos.js';
import { trabajadores } from './trabajadores.tablas.js';

/** La condición rige en la fecha: desde antes o ese día y hasta después o sin fin. */
const vigenteEn = (fecha: string) =>
  and(
    lte(condiciones.vigenteDesde, fecha),
    or(isNull(condiciones.vigenteHasta), sql`${condiciones.vigenteHasta} >= ${fecha}`),
  );

/** El trabajador tenía una relación laboral ese día. */
const conRelacionEn = (fecha: string) =>
  sql`exists (select 1 from ${relacionesLaborales}
    where ${relacionesLaborales.trabajadorId} = ${trabajadores.id}
      and ${relacionesLaborales.fechaDeInicio} <= ${fecha}
      and (${relacionesLaborales.fechaDeFin} is null or ${relacionesLaborales.fechaDeFin} >= ${fecha}))`;

/** Lee con todos los montos y la cuenta completa: quien entrega el resultado al usuario decide qué ve. */
export class ConsultasDeTrabajadoresDrizzle implements ConsultasDeTrabajadores {
  async listar(filtro: FiltroDeTrabajadores): Promise<TrabajadorDto[]> {
    const filtros: SQL[] = [];
    if (filtro.activo !== undefined) filtros.push(eq(trabajadores.activo, filtro.activo));
    if (filtro.soloConDatosIncompletos) filtros.push(eq(trabajadores.datosIncompletos, true));
    if (filtro.enFecha) filtros.push(conRelacionEn(filtro.enFecha));
    const filas = await this.consulta()
      .where(and(...filtros))
      .orderBy(asc(terceros.nombreMostrar));
    return filas.map(trabajadorDto);
  }

  async obtener(trabajadorId: string): Promise<TrabajadorDto> {
    const [fila] = await this.consulta().where(eq(trabajadores.id, trabajadorId));
    if (!fila) throw new RecursoNoEncontrado('El trabajador');
    return trabajadorDto(fila);
  }

  async relacionesDe(trabajadorId: string): Promise<RelacionDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(relacionesLaborales)
      .where(eq(relacionesLaborales.trabajadorId, trabajadorId))
      .orderBy(desc(relacionesLaborales.fechaDeInicio));
    const derivados = await derivadosDeRelaciones(filas);
    return filas.map((fila, i) => relacionDto(fila, derivados[i]!));
  }

  async condicionesDe(trabajadorId: string): Promise<CondicionDto[]> {
    const filas = await transaccionEnCurso()
      .select({ condicion: condiciones })
      .from(condiciones)
      .innerJoin(relacionesLaborales, eq(condiciones.relacionId, relacionesLaborales.id))
      .where(eq(relacionesLaborales.trabajadorId, trabajadorId))
      .orderBy(desc(condiciones.vigenteDesde));
    return condicionesConConceptos(filas.map(({ condicion }) => condicion));
  }

  async condicion(condicionId: string): Promise<CondicionDto> {
    const filas = await transaccionEnCurso().select().from(condiciones).where(eq(condiciones.id, condicionId));
    const [dto] = await condicionesConConceptos(filas);
    if (!dto) throw new RecursoNoEncontrado('La condición');
    return dto;
  }

  async condicionesVigentesDelPuesto(puestoId: string, fecha: string): Promise<CondicionDelPuesto[]> {
    const filas = await transaccionEnCurso()
      .select({
        condicion: condiciones,
        trabajadorId: trabajadores.id,
        trabajadorNombre: terceros.nombreMostrar,
        trabajadorCodigo: trabajadores.codigo,
      })
      .from(condiciones)
      .innerJoin(relacionesLaborales, eq(condiciones.relacionId, relacionesLaborales.id))
      .innerJoin(trabajadores, eq(relacionesLaborales.trabajadorId, trabajadores.id))
      .innerJoin(terceros, eq(trabajadores.terceroId, terceros.id))
      .where(and(eq(condiciones.puestoId, puestoId), vigenteEn(fecha)))
      .orderBy(asc(terceros.nombreMostrar));
    const dtos = await condicionesConConceptos(filas.map(({ condicion }) => condicion));
    return filas.map(({ condicion: _condicion, ...quien }, indice) => ({
      ...quien,
      condicion: dtos[indice] as CondicionDto,
    }));
  }

  async existeMunicipio(departamentoCodigo: string, municipioCodigo: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ codigo: municipios.codigo })
      .from(municipios)
      .where(and(eq(municipios.departamentoCodigo, departamentoCodigo), eq(municipios.codigo, municipioCodigo)));
    return filas.length > 0;
  }

  async posiblesDuplicados(personas: PersonaParaDuplicados[]): Promise<boolean[]> {
    const resultado = await transaccionEnCurso().execute<{ respuesta: boolean[] }>(
      sql`select planilla.posibles_duplicados(${JSON.stringify(personas)}::jsonb) as respuesta`,
    );
    return resultado.rows[0]?.respuesta ?? [];
  }

  /** El tipo de pago de la condición que rige hoy a la persona, o `null` si no tiene relación vigente. */
  private tipoDePagoDeHoy() {
    const subconsulta = transaccionEnCurso()
      .select({ tipoDePago: condiciones.tipoDePago })
      .from(condiciones)
      .innerJoin(relacionesLaborales, eq(condiciones.relacionId, relacionesLaborales.id))
      .where(
        and(
          eq(relacionesLaborales.trabajadorId, trabajadores.id),
          lte(relacionesLaborales.fechaDeInicio, sql`current_date`),
          or(isNull(relacionesLaborales.fechaDeFin), sql`${relacionesLaborales.fechaDeFin} >= current_date`),
          lte(condiciones.vigenteDesde, sql`current_date`),
          or(isNull(condiciones.vigenteHasta), sql`${condiciones.vigenteHasta} >= current_date`),
        ),
      )
      .limit(1);
    return sql<TipoDePago | null>`(${subconsulta})`.as('tipo_de_pago_actual');
  }

  private consulta() {
    return transaccionEnCurso()
      .select({
        ...getTableColumns(trabajadores),
        nombre: terceros.nombreMostrar,
        dpi: terceros.dpi,
        tipoDePagoActual: this.tipoDePagoDeHoy(),
      })
      .from(trabajadores)
      .innerJoin(terceros, eq(trabajadores.terceroId, terceros.id));
  }
}
