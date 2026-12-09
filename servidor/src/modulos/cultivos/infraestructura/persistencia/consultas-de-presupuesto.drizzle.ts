import { asc, eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type { FilaDePresupuestoDto, RenglonDePresupuestoDto } from '../../aplicacion/dto/presupuesto.dto.js';
import type { ConsultasDePresupuesto } from '../../aplicacion/puertos/presupuesto.js';
import { ciclos } from './ciclos.tablas.js';
import { renglonesDePresupuesto } from './presupuesto.tablas.js';
import { rubros } from './rubros.tablas.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

const COLUMNAS = {
  renglon: renglonesDePresupuesto,
  rubroNombre: rubros.nombre,
  tipoDeLaborNombre: tiposDeLabor.nombre,
  articuloNombre: articulos.nombre,
  cicloCodigo: ciclos.codigo,
};

type FilaConNombres = {
  renglon: typeof renglonesDePresupuesto.$inferSelect;
  rubroNombre: string;
  tipoDeLaborNombre: string | null;
  articuloNombre: string | null;
  cicloCodigo: string;
};

function aDto({ renglon, rubroNombre, tipoDeLaborNombre, articuloNombre }: FilaConNombres): RenglonDePresupuestoDto {
  const { empresaId, localidadId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...datos } = renglon;
  return { ...datos, rubroNombre, tipoDeLaborNombre, articuloNombre };
}

export class ConsultasDePresupuestoDrizzle implements ConsultasDePresupuesto {
  async listar(cicloId: string): Promise<RenglonDePresupuestoDto[]> {
    const filas = await this.consultaBase()
      .where(eq(renglonesDePresupuesto.cicloId, cicloId))
      .orderBy(asc(renglonesDePresupuesto.mes), asc(renglonesDePresupuesto.concepto));
    return filas.map(aDto);
  }

  async obtener(renglonId: string): Promise<RenglonDePresupuestoDto> {
    const [fila] = await this.consultaBase().where(eq(renglonesDePresupuesto.id, renglonId));
    if (!fila) throw new RecursoNoEncontrado('El renglón del presupuesto');
    return aDto(fila);
  }

  async filasParaExcel(): Promise<FilaDePresupuestoDto[]> {
    const filas = await this.consultaBase().orderBy(
      asc(ciclos.codigo),
      asc(renglonesDePresupuesto.mes),
      asc(renglonesDePresupuesto.concepto),
    );
    return filas.map((fila) => ({ ...aDto(fila), cicloCodigo: fila.cicloCodigo }));
  }

  private consultaBase() {
    return transaccionEnCurso()
      .select(COLUMNAS)
      .from(renglonesDePresupuesto)
      .innerJoin(ciclos, eq(renglonesDePresupuesto.cicloId, ciclos.id))
      .innerJoin(rubros, eq(renglonesDePresupuesto.rubroId, rubros.id))
      .leftJoin(tiposDeLabor, eq(renglonesDePresupuesto.tipoDeLaborId, tiposDeLabor.id))
      .leftJoin(articulos, eq(renglonesDePresupuesto.articuloId, articulos.id));
  }
}
