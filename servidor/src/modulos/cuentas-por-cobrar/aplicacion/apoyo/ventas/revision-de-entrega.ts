import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { Caja } from '../../../dominio/caja.js';
import { exigirPagosDeEntrega } from '../../../dominio/condicion-de-venta.js';
import { CreditoNoDisponible, PedidoNoEntregable } from '../../../dominio/errores-de-credito.js';
import { RequiereInventarios } from '../../../dominio/errores-de-descarga.js';
import { TurnoNoAbierto, VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import { motivoDeControl, type MotivoDeControlPedido } from '../../../dominio/motivo-y-fecha-de-venta.js';
import { revisarCadaPago, sumaDePagos, type PagoCalculado } from '../../../dominio/pagos-de-venta.js';
import { lineasConDescarga } from '../../../dominio/descarga-de-venta.js';
import type { SolicitudDeEntrega } from '../../dto/venta.dto.js';
import type { PedidoPorEntregar, RepositorioDePedidos } from '../../puertos/puertos-de-pedidos.js';
import type { FuncionesDeLaEmpresa } from '../../puertos/puertos-de-ventas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { cajaParaVender } from './caja-de-la-venta.js';
import { PERMISO_DE_CREDITO } from './condiciones-de-la-venta.js';
import type { CreditoDeVenta, CreditoRevisado } from './credito-de-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';

export interface EntregaPorRevisar {
  operador: Operador;
  solicitud: SolicitudDeEntrega;
  asignaciones: AsignacionesDelUsuario;
}

/** Un pedido revisado y listo para entregarse. */
export interface EntregaRevisada {
  pedido: PedidoPorEntregar;
  caja: Caja;
  /** Nulo si no se cobra nada al entregar. */
  turnoId: string | null;
  pagos: PagoCalculado[];
  motivo: MotivoDeControlPedido;
  credito: CreditoRevisado;
  controlaExistencias: boolean;
}

export type DependenciasDeEntrega = DependenciasDeVentas & { pedidos: RepositorioDePedidos };

/** Comprueba que un pedido se pueda entregar: estado, caja, funciones, permisos, pagos, motivo y límite. */
export class RevisorDeEntrega {
  constructor(
    private readonly dependencias: DependenciasDeEntrega,
    private readonly credito: CreditoDeVenta,
  ) {}

  async revisar(entrada: EntregaPorRevisar): Promise<EntregaRevisada> {
    const pedido = await this.pedidoPendiente(entrada.solicitud.ventaId);
    const caja = await cajaParaVender(this.dependencias.cajas, pedido.cajaId);
    const funciones = await this.funciones(entrada, pedido);
    const pagos = await this.pagosDe(entrada, pedido);
    const turnoId = pagos.length > 0 ? await this.turnoDe(caja) : null;
    const motivo = await this.motivoDe(entrada, pedido);
    const credito = await this.creditoDe(entrada, { pedido, cobrado: sumaDePagos(pagos) });
    const controlaExistencias = await this.controla(entrada.operador, { pedido, funciones });
    return { pedido, caja, turnoId, pagos, motivo, credito, controlaExistencias };
  }

  private async pedidoPendiente(ventaId: string): Promise<PedidoPorEntregar> {
    const pedido = await this.dependencias.pedidos.bloquear(ventaId);
    if (!pedido) throw new RecursoNoEncontrado('La venta');
    if (pedido.estado !== 'vigente') throw new PedidoNoEntregable('La venta está anulada.');
    if (pedido.entrega !== 'pendiente') throw new PedidoNoEntregable('Esta venta ya se entregó.');
    if (pedido.clase !== 'control') throw new PedidoNoEntregable('Los pedidos formales todavía no se entregan aquí.');
    return pedido;
  }

  private async funciones({ asignaciones }: EntregaPorRevisar, pedido: PedidoPorEntregar) {
    const funciones = await this.dependencias.paraVender.funciones();
    const conCartera = pedido.condicion !== 'contado' || pedido.pagadoEnCentavos > 0;
    if (conCartera && !funciones?.cartera) throw new CreditoNoDisponible('La cartera está apagada.');
    if (pedido.condicion !== 'contado') this.exigirCredito(funciones, asignaciones);
    return funciones;
  }

  private exigirCredito(funciones: FuncionesDeLaEmpresa | null, asignaciones: AsignacionesDelUsuario): void {
    if (!funciones?.credito) throw new CreditoNoDisponible('El crédito está apagado para esta empresa.');
    if (!tienePermiso(asignaciones, PERMISO_DE_CREDITO)) {
      throw new AccesoDenegado('Entregar al crédito exige un permiso especial.');
    }
  }

  private async pagosDe({ solicitud }: EntregaPorRevisar, pedido: PedidoPorEntregar): Promise<PagoCalculado[]> {
    const ids = [...new Set(solicitud.pagos.map((pago) => pago.medioId))];
    const medios = await this.dependencias.paraVender.mediosDePago(ids);
    const pagos = revisarCadaPago(solicitud.pagos, new Map(medios.map((medio) => [medio.id.valor, medio])));
    exigirPagosDeEntrega({
      condicion: pedido.condicion,
      totalEnCentavos: aCentavos(pedido.total),
      anticipadoEnCentavos: pedido.pagadoEnCentavos,
      cobradoEnCentavos: sumaDePagos(pagos),
    });
    return pagos;
  }

  /** Lo cobrado al entregar entra al turno abierto de la caja del pedido; en la directa no se guarda dinero. */
  private async turnoDe(caja: Caja): Promise<string> {
    if (caja.esDirecta) throw new VentaInvalida('En la venta directa no se cobra al entregar: cobre desde Cobros.');
    const turnoId = await this.dependencias.paraVender.turnoAbierto(caja.id.valor);
    if (!turnoId) throw new TurnoNoAbierto('La caja no tiene un turno abierto: ábralo para cobrar.');
    return turnoId;
  }

  /** «Pedido sin entrega» deja de valer al entregar: se exige un motivo nuevo (CV-4). */
  private async motivoDe(
    { operador, solicitud }: EntregaPorRevisar,
    pedido: PedidoPorEntregar,
  ): Promise<MotivoDeControlPedido> {
    const actual = { motivo: pedido.motivoDeControl, texto: pedido.motivoDeControlTexto };
    const pedida = { motivo: solicitud.motivoDeControl, texto: solicitud.motivoDeControlTexto };
    if (pedido.motivoDeControl !== 'pedido_sin_entrega') return actual;
    const inscrita = await this.dependencias.paraVender.estaInscrita(operador.empresaId);
    return motivoDeControl(pedida, { inscrita });
  }

  private creditoDe(entrada: EntregaPorRevisar, { pedido, cobrado }: { pedido: PedidoPorEntregar; cobrado: number }) {
    const porFinanciar =
      pedido.condicion === 'contado' ? 0 : aCentavos(pedido.total) - pedido.pagadoEnCentavos - cobrado;
    return this.credito.revisar({
      operador: entrada.operador,
      asignaciones: entrada.asignaciones,
      clienteId: pedido.clienteId ?? '',
      porFinanciarEnCentavos: porFinanciar,
      cajaId: pedido.cajaId,
      referencia: pedido.id,
      autorizacionId: entrada.solicitud.autorizacionDeLimiteId,
    });
  }

  private async controla(
    operador: Operador,
    { pedido, funciones }: { pedido: PedidoPorEntregar; funciones: FuncionesDeLaEmpresa | null },
  ): Promise<boolean> {
    if (lineasConDescarga(pedido.lineas.map((linea) => ({ ...linea, loteId: null }))).length === 0) return false;
    const activo =
      funciones?.controlDeExistencias && (await this.dependencias.paraVender.inventariosContratados(operador.cuentaId));
    if (!activo) throw new RequiereInventarios('El pedido');
    return true;
  }
}
