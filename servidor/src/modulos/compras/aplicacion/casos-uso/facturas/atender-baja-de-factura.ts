import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenNoEditable } from '../../../dominio/errores.js';
import { RECURSO_DE_FACTURAS, type DependenciasDeFacturas } from './dependencias.js';

type Dependencias = Pick<DependenciasDeFacturas, 'unidadDeTrabajo' | 'facturas' | 'auditoria'>;

/** Responde a los avisos del Libro, dentro de su transacción y con la factura ya tomada por él. */
export class AtenderBajaDeFactura {
  constructor(private readonly dependencias: Dependencias) {}

  /** Al anularse, sus ligas se sueltan, también las de órdenes que quien anula no ve. */
  anular(operador: Operador, { documentoId }: { documentoId: string }): Promise<void> {
    const { unidadDeTrabajo, facturas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const soltadas = await facturas.soltarDelDocumento(documentoId, 'Se anuló el documento en el Libro de compras.');
      if (soltadas === 0) return;
      await auditoria.registrar({
        recurso: RECURSO_DE_FACTURAS,
        registroId: documentoId,
        accion: 'quitar',
        anterior: { documentoDeCompraId: documentoId, ligas: soltadas },
        motivo: 'Se anuló el documento en el Libro de compras.',
      });
    });
  }

  /** Lo que alguna vez se ligó no se elimina. @throws OrdenNoEditable. */
  eliminar(operador: Operador, { documentoId }: { documentoId: string }): Promise<void> {
    const { unidadDeTrabajo, facturas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if ((await facturas.ligasDelDocumento(documentoId)) > 0)
        throw new OrdenNoEditable('Este documento se ligó a una orden de compra: anúlelo en su lugar.');
    });
  }
}
