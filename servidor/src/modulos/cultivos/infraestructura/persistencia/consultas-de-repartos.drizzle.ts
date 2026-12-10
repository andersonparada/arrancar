import { and, asc, desc, eq, gte, inArray, lte, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiltrosDeRepartos, LineaDeRepartoDto, RepartoDto } from '../../aplicacion/dto/reparto.dto.js';
import type { ConsultasDeRepartos } from '../../aplicacion/puertos/repartos.js';
import { ciclos } from './ciclos.tablas.js';
import { lineasDeReparto, repartos } from './repartos.tablas.js';
import { rubros } from './rubros.tablas.js';

type FilaConNombre = { reparto: typeof repartos.$inferSelect; rubroNombre: string };

function condiciones(filtros: FiltrosDeRepartos): SQL[] {
  const lista: SQL[] = [];
  if (filtros.localidadId) lista.push(eq(repartos.localidadId, filtros.localidadId));
  if (filtros.desde) lista.push(gte(repartos.mes, filtros.desde));
  if (filtros.hasta) lista.push(lte(repartos.mes, filtros.hasta));
  if (filtros.incluirAnulados === false) lista.push(eq(repartos.estado, 'vigente'));
  return lista;
}

function aDto({ reparto: r, rubroNombre }: FilaConNombre, lineas: LineaDeRepartoDto[]): RepartoDto {
  return {
    id: r.id,
    localidadId: r.localidadId,
    mes: r.mes,
    fecha: r.fecha,
    base: r.base,
    deCierre: r.deCierre,
    rubroId: r.rubroId,
    rubroNombre,
    monto: r.monto,
    superficieUtilM2: r.superficieUtilM2,
    montoNoAbsorbido: r.montoNoAbsorbido,
    estado: r.estado,
    fechaDeAnulacion: r.fechaDeAnulacion,
    motivoDeAnulacion: r.motivoDeAnulacion,
    lineas,
    avisos: [],
  };
}

/** Los repartos con el nombre del rubro y sus líneas con el código del ciclo; la RLS limita empresa y localidad. */
export class ConsultasDeRepartosDrizzle implements ConsultasDeRepartos {
  async listar(filtros: FiltrosDeRepartos): Promise<RepartoDto[]> {
    const filas = await this.consulta()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(repartos.mes), desc(repartos.creadoEn));
    const lineas = await this.lineasDe(filas.map(({ reparto }) => reparto.id));
    return filas.map((fila) => aDto(fila, lineas.get(fila.reparto.id) ?? []));
  }

  async obtener(repartoId: string): Promise<RepartoDto> {
    const [fila] = await this.consulta().where(eq(repartos.id, repartoId));
    if (!fila) throw new RecursoNoEncontrado('El reparto');
    const lineas = await this.lineasDe([repartoId]);
    return aDto(fila, lineas.get(repartoId) ?? []);
  }

  private consulta() {
    return transaccionEnCurso()
      .select({ reparto: repartos, rubroNombre: rubros.nombre })
      .from(repartos)
      .innerJoin(rubros, eq(repartos.rubroId, rubros.id));
  }

  /** Las líneas de cada reparto, por código de ciclo. */
  private async lineasDe(ids: string[]): Promise<Map<string, LineaDeRepartoDto[]>> {
    const porReparto = new Map<string, LineaDeRepartoDto[]>();
    if (ids.length === 0) return porReparto;
    const filas = await transaccionEnCurso()
      .select({ linea: lineasDeReparto, cicloCodigo: ciclos.codigo })
      .from(lineasDeReparto)
      .innerJoin(ciclos, eq(lineasDeReparto.cicloId, ciclos.id))
      .where(inArray(lineasDeReparto.repartoId, ids))
      .orderBy(asc(ciclos.codigo));
    for (const { linea, cicloCodigo } of filas) {
      const dto = { cicloId: linea.cicloId, cicloCodigo, baseCalculada: linea.baseCalculada, monto: linea.monto };
      porReparto.set(linea.repartoId, [...(porReparto.get(linea.repartoId) ?? []), dto]);
    }
    return porReparto;
  }
}
