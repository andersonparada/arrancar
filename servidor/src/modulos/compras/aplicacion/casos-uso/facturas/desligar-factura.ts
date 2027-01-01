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
      const { filas, documentos } = await this.tomar(pedido.ligaId);
      await this.deshacerEnBodega(operador, filas, motivo);
      for (const id of documentos) await this.dependencias.vecinosDeLaFactura.exigirLibre(operador, id);
      await this.soltar(operador, { ligaId: pedido.ligaId, motivo }, filas);
    });
  }

  /** Primero la factura (y la que corrige, si es una nota) y después se vuelve a leer la liga. */
  private async tomar(ligaId: string): Promise<{ filas: FilaDeLiga[]; documentos: string[] }> {
    const { facturas } = this.dependencias;
    const [vista] = await facturas.deLaLiga(ligaId);
    if (!vista) throw new RecursoNoEncontrado('La liga');
    const afectado = (await facturas.documento(vista.documentoDeCompraId))?.documentoAfectadoId;
    const documentos = [vista.documentoDeCompraId, ...(afectado ? [afectado] : [])].sort();
    await facturas.bloquearDocumentos(documentos);
    const filas = await facturas.deLaLiga(ligaId);
    if (filas.some((fila) => !fila.vigente)) throw new OrdenNoEditable('Esa factura ya se desligó.');
    // La liga se deshace entera: quien no la ve toda no puede soltar solo su parte.
    if (filas.length !== (await facturas.partesVigentesDeLaLiga(ligaId)))
      throw new OrdenNoEditable('Parte de esta liga es de una orden que usted no ve: la desliga quien las ve todas.');
    const lineas = filas.map((fila) => fila.lineaDeOrdenId);
    if (await facturas.hayNotasLigadas(vista.documentoDeCompraId, lineas))
      throw new OrdenNoEditable('Desligue primero la nota que corrige esta factura.');
    return { filas, documentos };
  }

  private async deshacerEnBodega(operador: Operador, filas: readonly FilaDeLiga[], motivo: string): Promise<void> {
    const ligas = new Set(
      filas.flatMap((f) => [...f.ligasDeBodegaPosteriores, ...(f.facturaDeEntradaId ? [f.facturaDeEntradaId] : [])]),
    );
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
