import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavosEnteros } from '../../../dominio/decimales.js';
import { salidaSinFactura, type SalidaSinFactura } from '../../../dominio/sin-factura.js';
import type { DependenciasDeEntradasPorFacturar } from '../entradas-por-facturar/dependencias.js';

export interface PedidoSinFactura {
  documentoId: string;
  /** Lo que la persona va a pagar en total; no se le suma IVA. */
  total: string | null;
}

export class ConsultarSalidaSinFactura {
  constructor(private readonly dependencias: DependenciasDeEntradasPorFacturar) {}

  /** «No me van a dar factura»: qué documento registrar en el libro y con qué avisos. @throws RecursoNoEncontrado. */
  ejecutar(operador: Operador, { documentoId, total }: PedidoSinFactura): Promise<SalidaSinFactura> {
    const { unidadDeTrabajo, documentos, proveedores, estimacion, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const entrada = await documentos.buscar(documentoId);
      if (!entrada || entrada.clase !== 'entrada_por_facturar') throw new RecursoNoEncontrado('La entrada');
      const proveedorId = entrada.proveedorId!;
      const proveedor = await proveedores.buscar(proveedorId);
      const fecha = await reloj.hoy(operador);
      const datos = await estimacion.consultar(operador, { fecha, proveedorId, combustibles: [] });
      return salidaSinFactura(
        { esPersonaIndividual: proveedor?.esPersonaIndividual ?? false, regimenDeIva: datos.regimenDelProveedor },
        total ? aCentavosEnteros(total) : null,
      );
    });
  }
}
