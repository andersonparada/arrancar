import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Correlativos } from '../../../../../core/compartido/aplicacion/correlativos.js';
import { aCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import { SaldoAFavorAplicado } from '../../../../dominio/eventos-de-saldo.js';
import type { PagoDeLaPendiente, VentaPorRegistrarCertificada } from '../../../puertos/puertos-de-venta-certificada.js';
import { aplicarElAnticipo, type AnticipoPorAplicar } from '../aplicar-el-anticipo.js';
import { CobrosDeVenta } from '../cobros-de-venta.js';
import type { DependenciasDeCarteraDeVenta } from '../dependencias-de-cartera-de-venta.js';

export interface DependenciasDelDinero {
  cartera: DependenciasDeCarteraDeVenta;
  publicadorDeEventos: PublicadorEventos;
  correlativos: Correlativos;
}

export interface DineroPorRegistrar extends AnticipoPorAplicar {
  venta: VentaPorRegistrarCertificada;
  fechaDeLaEntrega: string;
}

/**
 * El dinero de la venta al certificar: primero el anticipo que ya tenía recibo y después un recibo por cada pago que
 * no lo tenía, con la fecha en que entró el dinero y asentado con la de la factura (§14, dictamen del contador).
 */
export class DineroDeLaCertificada {
  private readonly cobros: CobrosDeVenta;

  constructor(private readonly dependencias: DependenciasDelDinero) {
    this.cobros = new CobrosDeVenta({
      ...dependencias.cartera,
      publicadorEventos: dependencias.publicadorDeEventos,
      correlativos: dependencias.correlativos,
    });
  }

  async registrar(operador: Operador, dinero: DineroPorRegistrar): Promise<void> {
    const conRecibos = (await this.dependencias.cartera.ventas.cobrosDeLaVenta(dinero.ventaId)).length > 0;
    let falta = dinero.faltaCentavos - (await this.anticipo(operador, dinero));
    // Si ya había recibos, son los del anticipo: lo que se pagó al tomar el pedido.
    const sinRecibo = dinero.venta.pagos.filter((pago) => !(conRecibos && pago.conLaVenta));
    for (const conLaVenta of [true, false]) {
      const pagos = sinRecibo.filter((pago) => pago.conLaVenta === conLaVenta);
      if (pagos.length === 0) continue;
      const fecha = conLaVenta ? dinero.venta.fecha : dinero.fechaDeLaEntrega;
      await this.recibos(operador, { ...dinero, faltaCentavos: falta }, { pagos, fecha });
      falta = Math.max(0, falta - pagos.reduce((suma, pago) => suma + aCentavos(pago.monto), 0));
    }
  }

  private async anticipo(operador: Operador, dinero: DineroPorRegistrar): Promise<number> {
    const aplicados = await aplicarElAnticipo(this.dependencias.cartera, dinero);
    const { clienteId, cargoId, fecha } = dinero;
    const comunes = { empresaId: operador.empresaId, clienteId, fecha, cargoId, cruceId: null };
    await this.dependencias.publicadorDeEventos.publicar(
      aplicados.map((aplicado) => new SaldoAFavorAplicado({ ...comunes, ...aplicado })),
    );
    return aplicados.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  }

  private async recibos(
    operador: Operador,
    { venta, ventaId, clienteId, cargoId, fecha: fechaDeLaFactura, faltaCentavos }: DineroPorRegistrar,
    { pagos, fecha }: { pagos: PagoDeLaPendiente[]; fecha: string },
  ): Promise<void> {
    await this.cobros.registrar(operador, {
      ...{ ventaId, clienteId, cajaId: venta.cajaId, esDirecta: venta.esDirecta, fecha, pagos, cargoId },
      ...{ anticipo: null, claseDeRecibo: 'cobro' },
      alCertificar: { fecha: fechaDeLaFactura, faltaCentavos },
    });
  }
}
