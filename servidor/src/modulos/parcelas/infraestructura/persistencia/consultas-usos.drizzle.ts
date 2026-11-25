import { and, desc, eq, getTableColumns, gte, isNull, lte, or } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { UsoDto } from '../../aplicacion/dto/uso.dto.js';
import type { ConsultasUsos } from '../../aplicacion/puertos/usos.js';
import { avisosDeLaLinea } from '../../dominio/avisos-de-uso.js';
import { parcelas } from './parcelas.tablas.js';
import { mapeadorDeUso } from './uso.mapeador.js';
import { usos } from './usos.tablas.js';

/** Los usos solo se leen unidos a su parcela: así el alcance por localidad también los protege. */
export class ConsultasUsosDrizzle implements ConsultasUsos {
  async listar(parcelaId: string): Promise<UsoDto[]> {
    const filas = await this.consulta().where(eq(usos.parcelaId, parcelaId)).orderBy(desc(usos.desde));
    const avisos = avisosDeLaLinea(filas);
    return filas.map((fila) => ({ ...mapeadorDeUso.aDto(fila), avisos: avisos.get(fila.id) ?? [] }));
  }

  async obtener(usoId: string): Promise<UsoDto> {
    const [fila] = await this.consulta().where(eq(usos.id, usoId));
    if (!fila) throw new RecursoNoEncontrado('El período de uso');
    return (await this.listar(fila.parcelaId)).find(({ id }) => id === usoId) ?? mapeadorDeUso.aDto(fila);
  }

  async enFecha(parcelaId: string, fecha: string): Promise<UsoDto | null> {
    const [fila] = await this.consulta()
      .where(and(eq(usos.parcelaId, parcelaId), lte(usos.desde, fecha), or(isNull(usos.hasta), gte(usos.hasta, fecha))))
      .limit(1);
    return fila ? mapeadorDeUso.aDto(fila) : null;
  }

  async delContrato(contratoId: string): Promise<UsoDto[]> {
    const filas = await this.consulta().where(eq(usos.contratoId, contratoId)).orderBy(desc(usos.desde));
    return filas.map((fila) => mapeadorDeUso.aDto(fila));
  }

  async hay(parcelaId: string): Promise<boolean> {
    const [fila] = await this.consulta().where(eq(usos.parcelaId, parcelaId)).limit(1);
    return fila !== undefined;
  }

  private consulta() {
    return transaccionEnCurso()
      .select(getTableColumns(usos))
      .from(usos)
      .innerJoin(parcelas, eq(usos.parcelaId, parcelas.id));
  }
}
