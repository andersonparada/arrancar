import { and, desc, eq, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { activos } from '../../../activos-fijos/infraestructura/persistencia/activos.tablas.js';
import type { CargoDto, FiltrosDeCargos } from '../../aplicacion/dto/cargo-de-depreciacion.dto.js';
import type { ConsultasDeCargos } from '../../aplicacion/puertos/cargos-de-depreciacion.js';
import { cargosPorDepreciacion as cargos } from './cargos-por-depreciacion.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { rubros } from './rubros.tablas.js';

function condiciones(filtros: FiltrosDeCargos): SQL[] {
  const lista: SQL[] = [];
  if (filtros.localidadId) lista.push(eq(cargos.localidadId, filtros.localidadId));
  if (filtros.mes) lista.push(eq(cargos.mes, filtros.mes));
  if (filtros.activoFijoId) lista.push(eq(cargos.activoFijoId, filtros.activoFijoId));
  if (filtros.cicloId) lista.push(eq(cargos.cicloId, filtros.cicloId));
  if (filtros.incluirAnulados === false) lista.push(eq(cargos.estado, 'vigente'));
  return lista;
}

type Fila = {
  cargo: typeof cargos.$inferSelect;
  activoCodigo: string;
  activoDescripcion: string;
  rubroNombre: string;
  cicloCodigo: string | null;
};

function aDto({ cargo: c, activoCodigo, activoDescripcion, rubroNombre, cicloCodigo }: Fila): CargoDto {
  return {
    id: c.id,
    activoFijoId: c.activoFijoId,
    activoCodigo,
    activoDescripcion,
    mes: c.mes,
    fecha: c.fecha,
    localidadId: c.localidadId,
    cicloId: c.cicloId,
    cicloCodigo,
    rubroId: c.rubroId,
    rubroNombre,
    monto: c.monto,
    forma: c.forma,
    estado: c.estado,
    fechaDeAnulacion: c.fechaDeAnulacion,
    motivoDeAnulacion: c.motivoDeAnulacion,
    avisos: [],
  };
}

/** Los cargos con el activo, el rubro y el ciclo por su nombre; la RLS limita empresa y localidad. */
export class ConsultasDeCargosDrizzle implements ConsultasDeCargos {
  async listar(filtros: FiltrosDeCargos): Promise<CargoDto[]> {
    const filas = await this.consulta()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(cargos.mes), desc(cargos.creadoEn));
    return filas.map(aDto);
  }

  async obtener(cargoId: string): Promise<CargoDto> {
    const [fila] = await this.consulta().where(eq(cargos.id, cargoId));
    if (!fila) throw new RecursoNoEncontrado('El cargo por depreciación');
    return aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso()
      .select({
        cargo: cargos,
        activoCodigo: activos.codigo,
        activoDescripcion: activos.descripcion,
        rubroNombre: rubros.nombre,
        cicloCodigo: ciclos.codigo,
      })
      .from(cargos)
      .innerJoin(activos, eq(cargos.activoFijoId, activos.id))
      .innerJoin(rubros, eq(cargos.rubroId, rubros.id))
      .leftJoin(ciclos, eq(cargos.cicloId, ciclos.id));
  }
}
