import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConceptoDeCajaDto } from '../../aplicacion/dto/concepto-de-caja.dto.js';
import type { ConsultasConceptosDeCaja } from '../../aplicacion/puertos/consultas-conceptos-de-caja.js';
import { mapeadorDeConceptoDeCaja } from './concepto-de-caja.mapeador.js';
import { conceptosDeCaja } from './catalogos-de-caja.tablas.js';

const columnas = { ...getTableColumns(conceptosDeCaja) };

export class ConsultasConceptosDeCajaDrizzle implements ConsultasConceptosDeCaja {
  async listar(): Promise<ConceptoDeCajaDto[]> {
    const filas = await this.consulta().orderBy(asc(conceptosDeCaja.nombre));
    return filas.map(mapeadorDeConceptoDeCaja.aDto);
  }

  async obtener(conceptoDeCajaId: string): Promise<ConceptoDeCajaDto> {
    const [fila] = await this.consulta().where(eq(conceptosDeCaja.id, conceptoDeCajaId));
    if (!fila) throw new RecursoNoEncontrado('El concepto de caja');
    return mapeadorDeConceptoDeCaja.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(conceptosDeCaja);
  }
}
