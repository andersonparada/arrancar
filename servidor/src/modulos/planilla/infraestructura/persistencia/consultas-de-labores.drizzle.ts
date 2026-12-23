import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FormaDeLaborDto, LaborDto } from '../../aplicacion/dto/labor.dto.js';
import type { ConsultasDeLabores } from '../../aplicacion/puertos/puertos-de-labores.js';
import { conceptos } from './conceptos.tablas.js';
import { formasDeLabor, labores } from './labores.tablas.js';

const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, empresaId, ...columnasDeForma } =
  getTableColumns(formasDeLabor);

export class ConsultasDeLaboresDrizzle implements ConsultasDeLabores {
  async listar(): Promise<LaborDto[]> {
    const filas = await transaccionEnCurso().select().from(labores).orderBy(asc(labores.nombre));
    const formas = await this.formas();
    return filas.map((fila) => laborDtoDe(fila, formas));
  }

  async obtener(laborId: string): Promise<LaborDto> {
    const [fila] = await transaccionEnCurso().select().from(labores).where(eq(labores.id, laborId));
    if (!fila) throw new RecursoNoEncontrado('La labor');
    return laborDtoDe(fila, await this.formas(laborId));
  }

  private async formas(laborId?: string): Promise<FormaDeLaborDto[]> {
    const consulta = transaccionEnCurso()
      .select({ ...columnasDeForma, conceptoNombre: conceptos.nombre })
      .from(formasDeLabor)
      .innerJoin(conceptos, eq(formasDeLabor.conceptoId, conceptos.id))
      .orderBy(asc(formasDeLabor.creadoEn), asc(formasDeLabor.id));
    const filas = await (laborId ? consulta.where(eq(formasDeLabor.laborId, laborId)) : consulta);
    return filas.map((fila) => ({ ...fila, preciosVigentes: [], preciosProximos: [] }));
  }
}

function laborDtoDe(fila: typeof labores.$inferSelect, formas: FormaDeLaborDto[]): LaborDto {
  const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, empresaId, ...labor } = fila;
  return { ...labor, formas: formas.filter((forma) => forma.laborId === fila.id) };
}
