import { asc, eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConceptoDto } from '../../aplicacion/dto/concepto.dto.js';
import type { ConsultasConceptos } from '../../aplicacion/puertos/consultas-conceptos.js';
import { mapeadorDeConcepto } from './concepto.mapeador.js';
import { conceptosBase } from './conceptos-base.tablas.js';
import { conceptos } from './conceptos.tablas.js';

export class ConsultasConceptosDrizzle implements ConsultasConceptos {
  async listar(): Promise<ConceptoDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(conceptos)
      .orderBy(asc(conceptos.ordenEnRecibo), asc(conceptos.nombre));
    const bases = await this.bases();
    return filas.map((fila) => mapeadorDeConcepto.aDto(fila, bases.get(fila.id) ?? []));
  }

  async obtener(conceptoId: string): Promise<ConceptoDto> {
    const [fila] = await transaccionEnCurso().select().from(conceptos).where(eq(conceptos.id, conceptoId));
    if (!fila) throw new RecursoNoEncontrado('El concepto');
    const bases = await this.bases();
    return mapeadorDeConcepto.aDto(fila, bases.get(conceptoId) ?? []);
  }

  /** Las bases de cada concepto de la empresa, por concepto. */
  private async bases(): Promise<Map<string, string[]>> {
    const filas = await transaccionEnCurso()
      .select({ concepto: conceptosBase.conceptoId, base: conceptosBase.conceptoBaseId })
      .from(conceptosBase);
    const porConcepto = new Map<string, string[]>();
    for (const { concepto, base } of filas) porConcepto.set(concepto, [...(porConcepto.get(concepto) ?? []), base]);
    return porConcepto;
  }
}
