import { and, eq } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MarcasDeInventario } from '../../aplicacion/puertos/puertos-de-marca-de-inventario.js';
import type { LineaParaMarcar } from '../../dominio/marca-de-inventario.js';
import { documentos } from './documentos.tablas.js';
import { facturasAnteriores } from './facturas-anteriores.tablas.js';
import { lineasDeDocumento } from './lineas-de-documento.tablas.js';

interface DocumentoDeLaLinea {
  estado: string;
  tipo: string;
  documentoAfectadoId: string | null;
  facturaAnteriorId: string | null;
}

/** La emisión de la factura que corrige una nota, sea del libro o del sistema anterior. */
async function emisionDeLaAfectada({ tipo, documentoAfectadoId, facturaAnteriorId }: DocumentoDeLaLinea) {
  if (tipo !== 'nota_de_credito') return null;
  const tabla = documentoAfectadoId ? documentos : facturasAnteriores;
  const id = documentoAfectadoId ?? facturaAnteriorId;
  if (!id) return null;
  const [factura] = await transaccionEnCurso()
    .select({ fechaEmision: tabla.fechaEmision })
    .from(tabla)
    .where(eq(tabla.id, id));
  return factura?.fechaEmision ?? null;
}

function comoLineaParaMarcar(
  linea: typeof lineasDeDocumento.$inferSelect,
  documento: DocumentoDeLaLinea,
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
    documentoAfectadoId: documento.tipo === 'nota_de_credito' ? documento.documentoAfectadoId : null,
    costoCentavos:
      aCentavos(linea.total) -
      aCentavos(linea.iva) +
      aCentavos(linea.ivaNoAcreditable) -
      aCentavos(linea.costoRebajado),
    ivaNoAcreditableCentavos: aCentavos(linea.ivaNoAcreditable),
  };
}

/** Las líneas del libro de la empresa activa (RLS por empresa). */
export class MarcasDeInventarioDrizzle implements MarcasDeInventario {
  async buscar(lineaId: string, documentoId: string): Promise<LineaParaMarcar | null> {
    const transaccion = transaccionEnCurso();
    const [documento] = await transaccion
      .select({
        estado: documentos.estado,
        tipo: documentos.tipo,
        documentoAfectadoId: documentos.documentoAfectadoId,
        facturaAnteriorId: documentos.facturaAnteriorId,
      })
      .from(documentos)
      .where(eq(documentos.id, documentoId))
      .for('share');
    if (!documento) return null;
    const [linea] = await transaccion
      .select()
      .from(lineasDeDocumento)
      .where(and(eq(lineasDeDocumento.id, lineaId), eq(lineasDeDocumento.documentoId, documentoId)));
    if (!linea) return null;
    const emisionDeLaFacturaAfectada = await emisionDeLaAfectada(documento);
    return { ...comoLineaParaMarcar(linea, documento), emisionDeLaFacturaAfectada };
  }

  async cambiar(lineaId: string, marca: { esInventario: boolean; enPuenteDeInventario: boolean }): Promise<void> {
    await transaccionEnCurso().update(lineasDeDocumento).set(marca).where(eq(lineasDeDocumento.id, lineaId));
  }
}
