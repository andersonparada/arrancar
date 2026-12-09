import { and, asc, eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { VariedadConCultivoDto, VariedadDto } from '../../aplicacion/dto/variedad.dto.js';
import type { ConsultasVariedades } from '../../aplicacion/puertos/consultas-variedades.js';
import { cultivos } from './cultivos.tablas.js';
import { mapeadorDeVariedad } from './variedad.mapeador.js';
import { variedades } from './variedades.tablas.js';

export class ConsultasVariedadesDrizzle implements ConsultasVariedades {
  async listarDeCultivo(cultivoId: string): Promise<VariedadDto[]> {
    await this.exigirCultivo(cultivoId);
    const filas = await transaccionEnCurso()
      .select()
      .from(variedades)
      .where(eq(variedades.cultivoId, cultivoId))
      .orderBy(asc(variedades.nombre));
    return filas.map(mapeadorDeVariedad.aDto);
  }

  async listarTodas(): Promise<VariedadConCultivoDto[]> {
    const filas = await transaccionEnCurso()
      .select({ variedad: variedades, cultivoNombre: cultivos.nombre })
      .from(variedades)
      .innerJoin(cultivos, eq(variedades.cultivoId, cultivos.id))
      .orderBy(asc(cultivos.nombre), asc(variedades.nombre));
    return filas.map(({ variedad, cultivoNombre }) => ({ ...mapeadorDeVariedad.aDto(variedad), cultivoNombre }));
  }

  async obtener(cultivoId: string, variedadId: string): Promise<VariedadDto> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(variedades)
      .where(and(eq(variedades.id, variedadId), eq(variedades.cultivoId, cultivoId)));
    if (!fila) throw new RecursoNoEncontrado('La variedad');
    return mapeadorDeVariedad.aDto(fila);
  }

  exigirCultivo(cultivoId: string): Promise<void> {
    return exigirQueExista(cultivos, cultivoId, 'El cultivo');
  }
}
