import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { CalculoDeVenta } from '../../../dominio/calculo-de-lineas.js';
import {
  exigirPagosSegunCondicion,
  usaCartera,
  type PagosSegunCondicion,
} from '../../../dominio/condicion-de-venta.js';
import {
  CondicionDeVentaInvalida,
  CreditoNoDisponible,
  PedidosDeshabilitados,
} from '../../../dominio/errores-de-credito.js';
import type { PropiedadesDeForma } from '../../../dominio/forma-de-venta.js';
import { revisarCadaPago, sumaDePagos, type PagoCalculado } from '../../../dominio/pagos-de-venta.js';
import type { SolicitudDeVenta } from '../../dto/venta.dto.js';
import type { FuncionesDeLaEmpresa } from '../../puertos/puertos-de-ventas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { revisarElAnticipo } from '../cobros/anticipo-del-cobro.js';
import type { CreditoDeVenta } from './credito-de-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import type { EntradaDeVenta, VentaPreparada } from './venta-preparada.js';

export const PERMISO_DE_CREDITO = 'cuentas-por-cobrar.ventas.credito';
export const PERMISO_DE_PEDIDO = 'cuentas-por-cobrar.ventas.crear-pedido';

export type CondicionesDeLaVenta = Pick<
  VentaPreparada,
  'condicion' | 'entrega' | 'pagos' | 'pagadoEnCentavos' | 'anticipo' | 'limiteExcedido' | 'avisos'
>;

export interface VentaPorCondicionar {
  entrada: EntradaDeVenta;
  calculo: CalculoDeVenta;
  funciones: FuncionesDeLaEmpresa;
  forma: Pick<PropiedadesDeForma, 'admiteCredito'>;
  clienteId: string | null;
  inscrita: boolean;
  fecha: string;
}

/** Contado, crédito, mixto o pedido (§4.4 y §4.5): qué pagos admite, qué función y permisos pide y qué se anticipa. */
export class ResolutorDeCondicion {
  constructor(
    private readonly dependencias: DependenciasDeVentas,
    private readonly credito: CreditoDeVenta,
  ) {}

  async resolver(venta: VentaPorCondicionar): Promise<CondicionesDeLaVenta> {
    const { solicitud } = venta.entrada;
    const pagos = await this.pagosDe(solicitud);
    const datos: PagosSegunCondicion = {
      condicion: solicitud.condicion ?? 'contado',
      entrega: solicitud.entrega ?? 'entregada',
      totalEnCentavos: venta.calculo.totalEnCentavos,
      pagadoEnCentavos: sumaDePagos(pagos),
      conCliente: venta.clienteId !== null,
    };
    await this.exigirPedidosHabilitados(venta, datos);
    this.exigirLoQueLaEmpresaYElUsuarioPermiten(venta, datos);
    exigirPagosSegunCondicion(datos);
    const anticipo = await this.anticipoDe(venta, datos);
    const credito = await this.creditoDe(venta, datos);
    return {
      ...{ condicion: datos.condicion, entrega: datos.entrega, pagos, pagadoEnCentavos: datos.pagadoEnCentavos },
      anticipo: anticipo.anticipo,
      limiteExcedido: credito.limiteExcedido,
      avisos: [...credito.avisos, ...anticipo.avisos],
    };
  }

  private async pagosDe({ pagos }: SolicitudDeVenta): Promise<PagoCalculado[]> {
    const ids = [...new Set(pagos.map((pago) => pago.medioId))];
    const medios = await this.dependencias.paraVender.mediosDePago(ids);
    return revisarCadaPago(pagos, new Map(medios.map((medio) => [medio.id.valor, medio])));
  }

  private async exigirPedidosHabilitados({ entrada }: VentaPorCondicionar, datos: PagosSegunCondicion) {
    if (datos.entrega !== 'pendiente') return;
    if (!(await this.dependencias.paraVender.pedidosHabilitados(entrada.operador))) {
      throw new PedidosDeshabilitados('Esta empresa no toma pedidos.');
    }
  }

  private exigirLoQueLaEmpresaYElUsuarioPermiten(venta: VentaPorCondicionar, datos: PagosSegunCondicion): void {
    if (usaCartera(datos) && !venta.funciones.cartera) {
      throw new CreditoNoDisponible('La cartera está apagada para esta empresa.');
    }
    if (datos.condicion !== 'contado') this.exigirCredito(venta);
    const { asignaciones } = venta.entrada;
    if (venta.inscrita && datos.entrega === 'pendiente' && !tienePermiso(asignaciones, PERMISO_DE_PEDIDO)) {
      throw new AccesoDenegado('En una empresa inscrita, registrar un pedido exige un permiso especial.');
    }
  }

  private exigirCredito({ entrada, funciones, forma }: VentaPorCondicionar): void {
    if (!funciones.credito) throw new CreditoNoDisponible('El crédito está apagado para esta empresa.');
    if (!forma.admiteCredito) throw new CondicionDeVentaInvalida('Esta forma de venta no admite crédito.');
    if (!tienePermiso(entrada.asignaciones, PERMISO_DE_CREDITO)) {
      throw new AccesoDenegado('Vender al crédito exige un permiso especial.');
    }
  }

  /** El pago de un pedido es un anticipo en la cartera y dice qué se anticipa (§24.10-F). */
  private async anticipoDe({ entrada, fecha }: VentaPorCondicionar, datos: PagosSegunCondicion) {
    const { anticipo } = entrada.solicitud;
    if (datos.entrega !== 'pendiente' || datos.pagadoEnCentavos === 0) {
      if (anticipo) throw new CondicionDeVentaInvalida('Solo un pedido con pago lleva los datos del anticipo.');
      return { anticipo: null, avisos: [] };
    }
    return revisarElAnticipo(this.dependencias.cartera, entrada.operador, {
      ...{ forma: 'caja', anticipo: anticipo ?? undefined, lineas: [] },
      montoCentavos: datos.pagadoEnCentavos,
      fecha,
    });
  }

  private creditoDe({ entrada, clienteId }: VentaPorCondicionar, datos: PagosSegunCondicion) {
    const conDeuda = datos.condicion !== 'contado' && clienteId !== null;
    const porRevisar = {
      operador: entrada.operador,
      asignaciones: entrada.asignaciones,
      clienteId: clienteId ?? '',
      porFinanciarEnCentavos: conDeuda ? datos.totalEnCentavos - datos.pagadoEnCentavos : 0,
      cajaId: entrada.solicitud.cajaId,
      referencia: entrada.solicitud.claveDeIdempotencia,
      autorizacionId: entrada.solicitud.autorizacionDeLimiteId ?? null,
    };
    return datos.entrega === 'entregada' ? this.credito.revisar(porRevisar) : this.credito.avisarPorPedido(porRevisar);
  }
}
