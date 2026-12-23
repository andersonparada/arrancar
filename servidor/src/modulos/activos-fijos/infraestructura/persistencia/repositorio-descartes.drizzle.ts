import { and, eq, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ClasificacionDeDescarte,
  DescarteDeLinea,
  NuevoDescarte,
  RepositorioDescartes,
} from '../../aplicacion/puertos/repositorio-descartes.js';
import { descartesDeLineas } from './descartes.tablas.js';

const columnas = {
  id: descartesDeLineas.id,
  lineaId: descartesDeLineas.lineaDeDocumentoId,
  documentoId: descartesDeLineas.documentoDeCompraId,
  motivo: descartesDeLineas.motivo,
  descartadaEn: descartesDeLineas.creadoEn,
  causa: descartesDeLineas.causa,
  conceptoDeGastoId: descartesDeLineas.conceptoDeGastoId,
  eventoPublicado: descartesDeLineas.eventoPublicado,
  vigente: descartesDeLineas.vigente,
};

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDescartesDrizzle implements RepositorioDescartes {
  vigente(lineaId: string): Promise<DescarteDeLinea | null> {
    return this.uno(and(eq(descartesDeLineas.lineaDeDocumentoId, lineaId), eq(descartesDeLineas.vigente, true))!);
  }

  porId(descarteId: string): Promise<DescarteDeLinea | null> {
    return this.uno(eq(descartesDeLineas.id, descarteId));
  }

  async agregar({ lineaId, documentoId, ...datos }: NuevoDescarte): Promise<void> {
    await transaccionEnCurso()
      .insert(descartesDeLineas)
      .values({ ...datos, documentoDeCompraId: documentoId, lineaDeDocumentoId: lineaId, eventoPublicado: true });
  }

  async devolver(descarteId: string, usuarioId: string, ahora: Date): Promise<void> {
    await this.cambiar(descarteId, { vigente: false, devueltoEn: ahora, devueltoPor: usuarioId });
  }

  async completar(descarteId: string, clasificacion: ClasificacionDeDescarte): Promise<void> {
    await this.cambiar(descarteId, { ...clasificacion, eventoPublicado: true });
  }

  private async cambiar(descarteId: string, cambios: Partial<typeof descartesDeLineas.$inferInsert>): Promise<void> {
    await transaccionEnCurso().update(descartesDeLineas).set(cambios).where(eq(descartesDeLineas.id, descarteId));
  }

  private async uno(filtro: SQL): Promise<DescarteDeLinea | null> {
    const [fila] = await transaccionEnCurso().select(columnas).from(descartesDeLineas).where(filtro);
    return fila ?? null;
  }
}
