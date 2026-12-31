import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ArchivoDeFactura } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { FacturaElectronicaDto } from '../../../dominio/factura-electronica.js';
import type {
  FacturaElectronicaDeVentas,
  FacturasDeVentas,
  VentasConCertificadorLeidas,
} from '../../puertos/puertos-de-factura-electronica.js';
import { FacturaRechazadaPorLaSat } from '../../../dominio/errores-de-facturas.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export interface DependenciasDeConsultaDeFactura {
  guardia: GuardiaDeFunciones;
  ventas: VentasConCertificadorLeidas;
  lector: FacturaElectronicaDeVentas;
  facturas: FacturasDeVentas;
}

export interface PedidoDeFactura {
  ventaId: string;
  /** El mostrador, con solo `ventas.crear`, pregunta nada más por lo que vendió él. */
  soloPropia: boolean;
}

/** @throws RecursoNoEncontrado si no la ve, no es suya o no lleva certificador. */
async function exigirVenta(dependencias: DependenciasDeConsultaDeFactura, operador: Operador, pedido: PedidoDeFactura) {
  const venta = await dependencias.ventas.leer(pedido.ventaId);
  if (!venta || (pedido.soloPropia && venta.vendidaPor !== operador.usuarioId)) {
    throw new RecursoNoEncontrado('La venta');
  }
}

export class ConsultarFacturaElectronica extends CasoDeUsoConFuncion<PedidoDeFactura, FacturaElectronicaDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeConsultaDeFactura) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, pedido: PedidoDeFactura): Promise<FacturaElectronicaDto> {
    await exigirVenta(this.dependencias, operador, pedido);
    const factura = await this.dependencias.lector.de(operador, pedido.ventaId);
    if (!factura) throw new RecursoNoEncontrado('La factura');
    return factura;
  }
}

export class DescargarFacturaElectronica extends CasoDeUsoConFuncion<
  PedidoDeFactura & { tipo: 'pdf' | 'xml' },
  ArchivoDeFactura
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeConsultaDeFactura) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si la venta no es suya o el archivo no está. */
  protected async correr(
    operador: Operador,
    pedido: PedidoDeFactura & { tipo: 'pdf' | 'xml' },
  ): Promise<ArchivoDeFactura> {
    await exigirVenta(this.dependencias, operador, pedido);
    const venta = await this.dependencias.ventas.leer(pedido.ventaId);
    // El XML guardado siempre se puede bajar; el PDF de la rechazada no, para que no circule.
    if (pedido.tipo === 'pdf' && venta?.rechazadaPorLaSat) throw new FacturaRechazadaPorLaSat();
    const { facturas } = this.dependencias;
    const archivo = await (pedido.tipo === 'xml'
      ? facturas.xmlGuardado(operador, pedido.ventaId)
      : facturas.archivo(operador, pedido.ventaId, pedido.tipo));
    if (!archivo) throw new RecursoNoEncontrado('El archivo de la factura');
    return archivo;
  }
}
