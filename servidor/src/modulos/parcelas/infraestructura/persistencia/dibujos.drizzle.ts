import { and, count, desc, eq, getTableColumns, isNull } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DibujoDto, DibujoResumenDto } from '../../aplicacion/dto/dibujo.dto.js';
import type { DibujoDelPlano, RepositorioDibujos } from '../../aplicacion/puertos/dibujos.js';
import type { Dibujo, DibujoId } from '../../dominio/dibujo/dibujo.js';
import { mapeadorDeDibujo } from './dibujo.mapeador.js';
import { dibujos } from './dibujos.tablas.js';
import { parcelas } from './parcelas.tablas.js';
import { usos } from './usos.tablas.js';

const COLUMNAS_DEL_PLANO = {
  parcelaId: dibujos.parcelaId,
  metodo: dibujos.metodo,
  areaCalculadaM2: dibujos.areaCalculadaM2,
  margenM2: dibujos.margenM2,
  precisionTipicaM: dibujos.precisionTipicaM,
  geometria: dibujos.geometriaDelPlano,
  usoVigente: usos.uso,
};

/** La lista no lee la figura completa ni las esquinas: pesan demasiado para traerlas de todos. */
const { geometria, esquinas, ...COLUMNAS_DE_LISTA } = getTableColumns(dibujos);

/**
 * La tabla lleva seguridad por empresa y por localidad. De lo ya guardado solo se puede cambiar el plano, el estado y
 * la anulación (lo demás no tiene privilegio de actualización).
 */
export class RepositorioDibujosDrizzle implements RepositorioDibujos {
  async buscarBloqueando(id: DibujoId): Promise<Dibujo | null> {
    const [fila] = await transaccionEnCurso().select().from(dibujos).where(eq(dibujos.id, id.valor)).for('update');
    return fila ? mapeadorDeDibujo.aEntidad(fila) : null;
  }

  async buscarPorClave(clave: string): Promise<Dibujo | null> {
    const [fila] = await transaccionEnCurso().select().from(dibujos).where(eq(dibujos.claveDeIdempotencia, clave));
    return fila ? mapeadorDeDibujo.aEntidad(fila) : null;
  }

  async agregar(dibujo: Dibujo): Promise<void> {
    await transaccionEnCurso().insert(dibujos).values(mapeadorDeDibujo.aFila(dibujo));
  }

  async guardar(dibujo: Dibujo): Promise<void> {
    const { enElPlano, estado, anuladoEn, anuladoPor, motivoDeAnulacion } = dibujo.instantanea();
    await transaccionEnCurso()
      .update(dibujos)
      .set({ enElPlano, estado, anuladoEn, anuladoPor, motivoDeAnulacion })
      .where(eq(dibujos.id, dibujo.id.valor));
  }

  async delPlano(localidadId: string): Promise<DibujoDelPlano[]> {
    return transaccionEnCurso()
      .select(COLUMNAS_DEL_PLANO)
      .from(dibujos)
      .innerJoin(parcelas, and(eq(parcelas.id, dibujos.parcelaId), eq(parcelas.activo, true)))
      .leftJoin(usos, and(eq(usos.parcelaId, dibujos.parcelaId), isNull(usos.hasta)))
      .where(and(eq(dibujos.localidadId, localidadId), eq(dibujos.enElPlano, true)));
  }

  async quitarDelPlano(parcelaId: string): Promise<void> {
    await transaccionEnCurso()
      .update(dibujos)
      .set({ enElPlano: false })
      .where(and(eq(dibujos.parcelaId, parcelaId), eq(dibujos.enElPlano, true)));
  }

  async listar(parcelaId: string): Promise<DibujoResumenDto[]> {
    const filas = await transaccionEnCurso()
      .select(COLUMNAS_DE_LISTA)
      .from(dibujos)
      .where(eq(dibujos.parcelaId, parcelaId))
      .orderBy(desc(dibujos.hechoEl), desc(dibujos.creadoEn));
    return filas.map(mapeadorDeDibujo.aResumen);
  }

  async contar(parcelaId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(dibujos)
      .where(eq(dibujos.parcelaId, parcelaId));
    return fila?.total ?? 0;
  }

  async hayEnElPlano(parcelaId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: dibujos.id })
      .from(dibujos)
      .where(and(eq(dibujos.parcelaId, parcelaId), eq(dibujos.enElPlano, true)))
      .limit(1);
    return filas.length > 0;
  }

  async obtener(dibujoId: string): Promise<DibujoDto> {
    const [fila] = await transaccionEnCurso().select().from(dibujos).where(eq(dibujos.id, dibujoId));
    if (!fila) throw new RecursoNoEncontrado('El dibujo');
    return mapeadorDeDibujo.aDto(fila);
  }

  async eliminarDe(parcelaId: string): Promise<DibujoDto[]> {
    const filas = await transaccionEnCurso().delete(dibujos).where(eq(dibujos.parcelaId, parcelaId)).returning();
    return filas.map(mapeadorDeDibujo.aDto);
  }
}
