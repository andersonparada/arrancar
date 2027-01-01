import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenNoEditable } from '../../../dominio/errores.js';
import { exigirMotivo } from '../../../dominio/reglas-de-la-orden.js';
import { deCentavos } from '../../../dominio/liga-con-factura.js';
import { ordenBloqueada, ordenLeida } from '../ordenes/dependencias.js';
import { cotejarDocumentos } from './cotejar.js';
import { RECURSO_DE_EXCEPCIONES, type DependenciasDeFacturas } from './dependencias.js';

export interface PedidoDeAceptar {
  ordenId: string;
  documentoId: string;
  motivo: string;
}

export class AceptarDiferencias {
  constructor(private readonly dependencias: DependenciasDeFacturas) {}

  /**
   * Da por buenas, con su motivo, las diferencias que hoy tiene la orden. Si después crecen, vuelven a avisar.
   * @throws RecursoNoEncontrado, OrdenNoEditable si no hay diferencias.
   */
  ejecutar(operador: Operador, pedido: PedidoDeAceptar): Promise<void> {
    const { unidadDeTrabajo, facturas, ahora } = this.dependencias;
    const { ordenId, documentoId } = pedido;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { motivo } = exigirMotivo({ usuarioId: operador.usuarioId, en: ahora(), motivo: pedido.motivo });
      await ordenLeida(this.dependencias, ordenId);
      await facturas.bloquearDocumentos([documentoId]);
      await ordenBloqueada(this.dependencias, ordenId);
      const diferencias = await this.diferenciasDe(operador, pedido);
      const propia = await facturas.esPropia(ordenId, operador.usuarioId);
      for (const { clase, monto } of diferencias)
        await facturas.aceptar({
          ...{ ordenId, documentoDeCompraId: documentoId, clase, monto, motivo, propia },
          aceptadaPor: operador.usuarioId,
        });
      await this.auditar(
        pedido,
        motivo,
        diferencias.map((d) => ({ clase: d.clase, monto: deCentavos(d.monto) })),
      );
    });
  }

  private async diferenciasDe(operador: Operador, { ordenId, documentoId }: PedidoDeAceptar) {
    const cotejadas = await cotejarDocumentos(this.dependencias, operador, [documentoId]);
    const diferencias = cotejadas.find((c) => c.ordenId === ordenId)?.diferencias ?? [];
    if (diferencias.length === 0) throw new OrdenNoEditable('Esa factura no tiene diferencias con la orden.');
    return diferencias;
  }

  private auditar(pedido: PedidoDeAceptar, motivo: string, diferencias: object[]): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_EXCEPCIONES,
      registroId: pedido.ordenId,
      accion: 'autorizar',
      anterior: { documentoDeCompraId: pedido.documentoId, diferencias },
      motivo,
    });
  }
}
