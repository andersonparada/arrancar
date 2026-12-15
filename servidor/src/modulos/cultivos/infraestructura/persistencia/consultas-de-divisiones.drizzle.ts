import { and, asc, desc, eq, inArray, or, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AjusteDeDivisionDto,
  DivisionDto,
  FiltrosDeDivisiones,
  RenglonDeDivisionDto,
} from '../../aplicacion/dto/division.dto.js';
import type { ConsultasDeDivisiones } from '../../aplicacion/puertos/divisiones.js';
import { ajustesDeLasDivisiones } from './consultas-de-ajustes-de-division.drizzle.js';
import { ciclos } from './ciclos.tablas.js';
import { divisionesDeCiclo, renglonesDeDivision } from './divisiones-de-ciclo.tablas.js';
import { rubros } from './rubros.tablas.js';

const origenes = alias(ciclos, 'origenes');
const nuevos = alias(ciclos, 'nuevos');

type Fila = { division: typeof divisionesDeCiclo.$inferSelect; origenCodigo: string; nuevoCodigo: string };

function condiciones(filtros: FiltrosDeDivisiones): SQL[] {
  const lista: SQL[] = [];
  const { cicloId } = filtros;
  if (cicloId) {
    const delCiclo = or(eq(divisionesDeCiclo.cicloDeOrigenId, cicloId), eq(divisionesDeCiclo.cicloNuevoId, cicloId));
    if (delCiclo) lista.push(delCiclo);
  }
  if (filtros.incluirAnuladas === false) lista.push(eq(divisionesDeCiclo.estado, 'vigente'));
  return lista;
}

function aDto(
  { division: d, origenCodigo, nuevoCodigo }: Fila,
  detalle: { renglones: RenglonDeDivisionDto[]; ajustes: AjusteDeDivisionDto[] },
): DivisionDto {
  return {
    id: d.id,
    localidadId: d.localidadId,
    cicloDeOrigenId: d.cicloDeOrigenId,
    cicloDeOrigenCodigo: origenCodigo,
    cicloNuevoId: d.cicloNuevoId,
    cicloNuevoCodigo: nuevoCodigo,
    fecha: d.fecha,
    areaTrasladadaM2: d.areaTrasladadaM2,
    areaDelOrigenM2: d.areaDelOrigenM2,
    monto: d.monto,
    politicaDeCostoTardio: d.politicaDeCostoTardio,
    estado: d.estado,
    fechaDeAnulacion: d.fechaDeAnulacion,
    motivoDeAnulacion: d.motivoDeAnulacion,
    ...detalle,
  };
}

/** Las divisiones con el código de sus dos ciclos y el nombre del rubro de cada renglón; la RLS limita empresa y localidad. */
export class ConsultasDeDivisionesDrizzle implements ConsultasDeDivisiones {
  async listar(filtros: FiltrosDeDivisiones): Promise<DivisionDto[]> {
    const filas = await this.consulta()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(divisionesDeCiclo.fecha), desc(divisionesDeCiclo.creadoEn));
    const ids = filas.map(({ division }) => division.id);
    const [renglones, ajustes] = [await this.renglonesDe(ids), await ajustesDeLasDivisiones(ids)];
    return filas.map((fila) =>
      aDto(fila, { renglones: renglones.get(fila.division.id) ?? [], ajustes: ajustes.get(fila.division.id) ?? [] }),
    );
  }

  async obtener(divisionId: string): Promise<DivisionDto> {
    const [fila] = await this.consulta().where(eq(divisionesDeCiclo.id, divisionId));
    if (!fila) throw new RecursoNoEncontrado('La división');
    const [renglones, ajustes] = [await this.renglonesDe([divisionId]), await ajustesDeLasDivisiones([divisionId])];
    return aDto(fila, { renglones: renglones.get(divisionId) ?? [], ajustes: ajustes.get(divisionId) ?? [] });
  }

  private consulta() {
    return transaccionEnCurso()
      .select({ division: divisionesDeCiclo, origenCodigo: origenes.codigo, nuevoCodigo: nuevos.codigo })
      .from(divisionesDeCiclo)
      .innerJoin(origenes, eq(divisionesDeCiclo.cicloDeOrigenId, origenes.id))
      .innerJoin(nuevos, eq(divisionesDeCiclo.cicloNuevoId, nuevos.id));
  }

  /** Los renglones de cada división, por nombre de rubro. */
  private async renglonesDe(ids: string[]): Promise<Map<string, RenglonDeDivisionDto[]>> {
    const porDivision = new Map<string, RenglonDeDivisionDto[]>();
    if (ids.length === 0) return porDivision;
    const filas = await transaccionEnCurso()
      .select({ renglon: renglonesDeDivision, rubroNombre: rubros.nombre })
      .from(renglonesDeDivision)
      .innerJoin(rubros, eq(renglonesDeDivision.rubroId, rubros.id))
      .where(inArray(renglonesDeDivision.divisionId, ids))
      .orderBy(asc(rubros.nombre));
    for (const { renglon, rubroNombre } of filas) {
      const dto = { rubroId: renglon.rubroId, rubroNombre, monto: renglon.monto };
      porDivision.set(renglon.divisionId, [...(porDivision.get(renglon.divisionId) ?? []), dto]);
    }
    return porDivision;
  }
}
