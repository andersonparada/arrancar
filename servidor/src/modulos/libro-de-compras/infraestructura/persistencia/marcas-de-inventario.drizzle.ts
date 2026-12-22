import { and, eq } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MarcasDeInventario } from '../../aplicacion/puertos/puertos-de-marca-de-inventario.js';
import type { LineaParaMarcar } from '../../dominio/marca-de-inventario.js';
import { documentos } from './documentos.tablas.js';
import { lineasDeDocumento } from './lineas-de-documento.tablas.js';

function comoLineaParaMarcar(
  linea: typeof lineasDeDocumento.$inferSelect,
  documento: { estado: string; tipo: string },
): LineaParaMarcar {
  const { id: lineaId, documentoId, numero, tipo, esActivoFijo, esInventario, conceptoId } = linea;
  return {
    lineaId,
    documentoId,
    numero,
    tipo,
    esActivoFijo,
    esInventario,
    conceptoId,
    documentoVigente: documento.estado === 'vigente',
    enPuenteDeInventario: linea.enPuenteDeInventario,
    esNotaDeCredito: documento.tipo === 'nota_de_credito',
    costoCentavos: aCentavos(linea.total) - aCentavos(linea.iva) + aCentavos(linea.ivaNoAcreditable),
    ivaNoAcreditableCentavos: aCentavos(linea.ivaNoAcreditable),
  };
}

/** Las líneas del libro de la empresa activa (RLS por empresa). */
export class MarcasDeInventarioDrizzle implements MarcasDeInventario {
  async buscar(lineaId: string, documentoId: string): Promise<LineaParaMarcar | null> {
    const transaccion = transaccionEnCurso();
    const [documento] = await transaccion
      .select({ estado: documentos.estado, tipo: documentos.tipo })
      .from(documentos)
      .where(eq(documentos.id, documentoId))
      .for('share');
    if (!documento) return null;
    const [linea] = await transaccion
      .select()
      .from(lineasDeDocumento)
      .where(and(eq(lineasDeDocumento.id, lineaId), eq(lineasDeDocumento.documentoId, documentoId)));
    if (!linea) return null;
    return comoLineaParaMarcar(linea, documento);
  }

  async cambiar(lineaId: string, marca: { esInventario: boolean; enPuenteDeInventario: boolean }): Promise<void> {
    await transaccionEnCurso().update(lineasDeDocumento).set(marca).where(eq(lineasDeDocumento.id, lineaId));
  }
}
