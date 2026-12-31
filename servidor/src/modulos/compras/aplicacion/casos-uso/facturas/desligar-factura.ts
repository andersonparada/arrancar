import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenNoEditable } from '../../../dominio/errores.js';
import { exigirMotivo } from '../../../dominio/reglas-de-la-orden.js';
import type { FilaDeLiga } from '../../puertos/facturas.js';
import { ordenBloqueada } from '../ordenes/dependencias.js';
import { RECURSO_DE_FACTURAS, type DependenciasDeFacturas } from './dependencias.js';

export class DesligarFacturaDeOrden {
  constructor(private readonly dependencias: DependenciasDeFacturas) {}

  /**
   * Suelta lo que se ligó de una vez, y su liga en Inventarios. No se puede con la factura autorizada o pagada, ni con
   * notas ligadas sobre lo mismo.
   * @throws RecursoNoEncontrado, OrdenNoEditable y lo de Cuentas por pagar e Inventarios.
   */
  ejecutar(operador: Operador, pedido: { ligaId: string; motivo: string }): Promise<void> {
    const { unidadDeTrabajo, ahora } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { motivo } = exigirMotivo({ usuarioId: operador.usuarioId, en: ahora(), motivo: pedido.motivo });
      const filas = await this.tomar(pedido.ligaId);
      await this.deshacerEnBodega(operador, filas, motivo);
      await this.dependencias.vecinosDeLaFactura.exigirLibre(operador, filas[0]!.documentoDeCompraId);
      await this.soltar(operador, { ligaId: pedido.ligaId, motivo }, filas);
    });
  }

  /** Primero la factura y después se vuelve a leer la liga. */
  private async tomar(ligaId: string): Promise<FilaDeLiga[]> {
    const { facturas } = this.dependencias;
    const [vista] = await facturas.deLaLiga(ligaId);
    if (!vista) throw new RecursoNoEncontrado('La liga');
    await facturas.bloquearDocumentos([vista.documentoDeCompraId]);
    const filas = await facturas.deLaLiga(ligaId);
    if (filas.some((fila) => !fila.vigente)) throw new OrdenNoEditable('Esa factura ya se desligó.');
    const lineas = filas.map((fila) => fila.lineaDeOrdenId);
    if (await facturas.hayNotasLigadas(vista.documentoDeCompraId, lineas))
      throw new OrdenNoEditable('Desligue primero la nota que corrige esta factura.');
    return filas;
  }

  private async deshacerEnBodega(operador: Operador, filas: readonly FilaDeLiga[], motivo: string): Promise<void> {
    const ligas = new Set(filas.flatMap((f) => (f.facturaDeEntradaId ? [f.facturaDeEntradaId] : [])));
    for (const ligaId of ligas) await this.dependencias.bodegaDeFacturas.desligar(operador, { ligaId, motivo });
  }

  private async soltar(
    operador: Operador,
    { ligaId, motivo }: { ligaId: string; motivo: string },
    filas: readonly FilaDeLiga[],
  ): Promise<void> {
    const { facturas, repositorio, auditoria, ahora } = this.dependencias;
    for (const id of [...new Set(filas.map((f) => f.ordenId))].sort()) {
      const orden = await ordenBloqueada(this.dependencias, id);
      orden.anotarFactura();
      await repositorio.guardar(orden);
    }
    await facturas.soltarLiga(ligaId, { usuarioId: operador.usuarioId, en: ahora(), motivo });
    await facturas.apagarExcepciones(filas[0]!.documentoDeCompraId);
    await auditoria.registrar({
      recurso: RECURSO_DE_FACTURAS,
      registroId: ligaId,
      accion: 'quitar',
      anterior: {
        documentoDeCompraId: filas[0]!.documentoDeCompraId,
        partes: filas.map((f) => ({ ordenId: f.ordenId, cantidad: f.cantidad, total: String(f.total) })),
      },
      motivo,
    });
  }
}
