import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type {
  AnulacionDeFacturaDeUnaVenta,
  FacturaDeUnaVenta,
  NotaDeUnaVenta,
  RevisionDelMesDelImpuesto,
  SustitucionDeFactura,
} from '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  OrdenesDeFactura,
  OrdenesDeNotas,
  OrdenesDeSustitucion,
  RevisionDelMes,
} from '../aplicacion/puertos/puertos-de-facturas.js';

export class OrdenesDeFacturaEnMediador
  implements OrdenesDeFactura, OrdenesDeNotas, OrdenesDeSustitucion, RevisionDelMes
{
  sustituir(operador: Operador, datos: SustitucionDeFactura) {
    return mediador.enviar(operador, 'libro-de-ventas.sustituir_documento', datos);
  }

  revisarMesDelImpuesto(operador: Operador, datos: RevisionDelMesDelImpuesto) {
    return mediador.enviar(operador, 'libro-de-ventas.revisar_mes_del_impuesto', datos);
  }

  tiposEnLaFecha(operador: Operador, fecha: string) {
    return mediador.enviar(operador, 'libro-de-ventas.tipos_de_factura', { fecha });
  }

  async facturaConAutorizacion(operador: Operador, autorizacion: string) {
    const factura = await mediador.enviar(operador, 'libro-de-ventas.buscar_autorizacion', { autorizacion });
    return factura?.documentoId ?? null;
  }

  registrar(operador: Operador, factura: FacturaDeUnaVenta) {
    return mediador.enviar(operador, 'libro-de-ventas.registrar_documento', factura);
  }

  registrarNota(operador: Operador, nota: NotaDeUnaVenta) {
    return mediador.enviar(operador, 'libro-de-ventas.registrar_nota_de_una_venta', nota);
  }

  anular(operador: Operador, anulacion: AnulacionDeFacturaDeUnaVenta) {
    return mediador.enviar(operador, 'libro-de-ventas.anular_documento', anulacion);
  }
}
