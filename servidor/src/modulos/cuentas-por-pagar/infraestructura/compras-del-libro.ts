import { and, eq, sql } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { DocumentoParaDestino } from '../../core/contratos/libro-de-compras.contratos.js';
import { documentos } from '../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type { ComprasDelLibroParaSaldos } from '../aplicacion/puertos/puertos-de-saldos-iniciales.js';
import { ComprasAnotadasEnElLibro, FacturaYaEnElLibro } from '../dominio/errores.js';

const COMPRAS_PAGADAS = 'libro-de-compras.compras_pagadas.activas';

export const anotaEnElLibro = ({ cuentaId, empresaId }: Pick<Operador, 'cuentaId' | 'empresaId'>): Promise<boolean> =>
  configuracion.lector.obtener<boolean>(COMPRAS_PAGADAS, { cuentaId, empresaId });

/**
 * La exclusión con «Compras ya pagadas» (LC-DP): con ella encendida no entran facturas nuevas. Las notas de facturas que
 * ya estaban aquí sí: siguen al destino de su factura.
 */
export class ComprasDelLibro implements ComprasDelLibroParaSaldos {
  /** @throws ComprasAnotadasEnElLibro */
  async exigirQueLlegueAqui(operador: Operador, documento: DocumentoParaDestino): Promise<void> {
    if (documento.documentoAfectadoId !== null || documento.tipo === 'nota_de_credito') return;
    if (await anotaEnElLibro(operador)) throw new ComprasAnotadasEnElLibro();
  }

  async exigirSaldoAdmitido(
    operador: Operador,
    saldo: Parameters<ComprasDelLibroParaSaldos['exigirSaldoAdmitido']>[1],
  ): Promise<void> {
    if (saldo.tipo !== 'nota_de_credito' && (await anotaEnElLibro(operador))) throw new ComprasAnotadasEnElLibro();
    const [repetida] = await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(
        and(
          eq(documentos.proveedorId, saldo.proveedorId),
          eq(documentos.numero, saldo.numero),
          sql`coalesce(${documentos.serie}, '') = ${saldo.serie ?? ''}`,
          eq(documentos.estado, 'vigente'),
        ),
      )
      .limit(1);
    if (repetida) throw new FacturaYaEnElLibro();
  }
}
