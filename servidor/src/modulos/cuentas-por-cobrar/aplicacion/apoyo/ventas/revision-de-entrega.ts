import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { Caja } from '../../../dominio/caja.js';
import { exigirPagosDeEntrega } from '../../../dominio/condicion-de-venta.js';
import { lineasConDescarga } from '../../../dominio/descarga-de-venta.js';
import { CreditoNoDisponible, PedidoNoEntregable } from '../../../dominio/errores-de-credito.js';
import { RequiereInventarios } from '../../../dominio/errores-de-descarga.js';
import { FuncionApagada, TurnoNoAbierto } from '../../../dominio/errores-de-ventas.js';
import { revisarCadaPago, sumaDePagos, type PagoCalculado } from '../../../dominio/pagos-de-venta.js';
import type { SolicitudDeEntrega } from '../../dto/venta.dto.js';
import type { PedidoPorEntregar, RepositorioDePedidos } from '../../puertos/puertos-de-pedidos.js';
import type { FuncionesDeLaEmpresa } from '../../puertos/puertos-de-ventas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { exigirDesdeElInicio } from '../fecha-desde-el-inicio.js';
import type { CertificacionDeLaVenta } from './certificador/certificacion-de-la-venta.js';
import { cajaParaVender, PERMISO_VENDER_SIN_TURNO } from './caja-de-la-venta.js';
import { PERMISO_DE_CREDITO } from './condiciones-de-la-venta.js';
import type { CreditoDeVenta, CreditoRevisado } from './credito-de-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { fiscalDeLaEntrega, type FiscalDeLaEntrega } from './fiscal-de-entrega.js';
import type { ResolutorDeCobroDirecto } from './resolutor-de-cobro-directo.js';
import type { CobroDirecto } from './venta-preparada.js';

const AVISO_DE_EFECTIVO_FUERA_DEL_TURNO = 'Guarde este efectivo aparte: no es del turno.';

export interface EntregaPorRevisar {
  operador: Operador;
  solicitud: SolicitudDeEntrega;
  asignaciones: AsignacionesDelUsuario;
  fecha: string;
}

/** Un pedido revisado y listo para entregarse. */
export interface EntregaRevisada {
  pedido: PedidoPorEntregar;
  caja: Caja;
  /** Nulo si no se cobra nada al entregar, y en la venta directa. */
  turnoId: string | null;
  pagos: PagoCalculado[];
  fiscal: FiscalDeLaEntrega;
  /** Lo que queda fiado al entregar, en centavos. */
  porCobrarEnCentavos: number;
  credito: CreditoRevisado;
  /** Solo lo cobrado al entregar en la venta directa. */
  cobroDirecto: CobroDirecto | null;
  controlaExistencias: boolean;
  avisos: string[];
}

export type DependenciasDeEntrega = DependenciasDeVentas & {
  pedidos: RepositorioDePedidos;
  /** Pide la factura de un pedido que se factura con certificador. */
  certificacion: Pick<CertificacionDeLaVenta, 'pedir'>;
};

interface Cobro {
  pedido: PedidoPorEntregar;
  caja: Caja;
  pagos: PagoCalculado[];
}

/** En la venta directa el permiso ocupa el lugar del turno abierto: se pide solo si se recibe dinero. */
function exigirPermisoDeCobroSinTurno(asignaciones: AsignacionesDelUsuario, { caja, pagos }: Cobro): void {
  if (!caja.esDirecta || pagos.length === 0 || tienePermiso(asignaciones, PERMISO_VENDER_SIN_TURNO)) return;
  throw new AccesoDenegado(
    'Cobrar este pedido en la venta directa, sin turno, exige un permiso especial. Pida a alguien con ese permiso ' +
      'que lo entregue y lo cobre',
  );
}

/** Comprueba que un pedido se pueda entregar: estado, caja, funciones, permisos, pagos, motivo y límite. */
export class RevisorDeEntrega {
  constructor(
    private readonly dependencias: DependenciasDeEntrega,
    private readonly resolutores: { credito: CreditoDeVenta; cobrosDirectos: ResolutorDeCobroDirecto },
  ) {}

  async revisar(entrada: EntregaPorRevisar): Promise<EntregaRevisada> {
    const pedido = await this.pedidoPendiente(entrada.solicitud.ventaId);
    await this.exigirElInicio(entrada);
    // Los recibos del anticipo antes que el turno: nadie los usa ni los anula mientras se entrega.
    await this.dependencias.cartera.ventas.bloquearCobros(pedido.id);
    const caja = await cajaParaVender(this.dependencias.cajas, pedido.cajaId);
    const pagos = await this.pagosDe(entrada, pedido);
    exigirPermisoDeCobroSinTurno(entrada.asignaciones, { pedido, caja, pagos });
    const porCobrar = porCobrarDe(pedido, sumaDePagos(pagos));
    const funciones = await this.funciones(entrada, { pedido, porCobrar });
    const turnoId = await this.turnoDe({ pedido, caja, pagos }, funciones);
    const fiscal = await fiscalDeLaEntrega(this.dependencias.paraVender, { ...entrada, pedido });
    const credito = await this.creditoDe(entrada, { pedido, porCobrar });
    const cobroDirecto = await this.cobroDirectoDe(entrada, { pedido, caja, pagos });
    const controlaExistencias = await this.controla(entrada.operador, { pedido, funciones });
    const avisos = [...credito.avisos, ...avisosDeCaja(funciones, cobroDirecto), ...(cobroDirecto?.avisos ?? [])];
    return {
      ...{ pedido, caja, turnoId, pagos, fiscal, credito, cobroDirecto, controlaExistencias, avisos },
      porCobrarEnCentavos: porCobrar,
    };
  }

  /** La entrega es de hoy: con la fecha de inicio en el futuro, todavía no se entrega nada. */
  private exigirElInicio({ operador, fecha }: EntregaPorRevisar): Promise<void> {
    const venta = { clase: 'entrega', hoy: fecha } as const;
    return exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, venta });
  }

  private async pedidoPendiente(ventaId: string): Promise<PedidoPorEntregar> {
    const pedido = await this.dependencias.pedidos.bloquear(ventaId);
    if (!pedido) throw new RecursoNoEncontrado('La venta');
    if (pedido.estado !== 'vigente') throw new PedidoNoEntregable('La venta está anulada.');
    if (pedido.entrega !== 'pendiente') throw new PedidoNoEntregable('Esta venta ya se entregó.');
    if (pedido.clase !== 'control' && pedido.estadoFiscal !== 'por_certificar') {
      throw new PedidoNoEntregable('Los pedidos formales todavía no se entregan aquí.');
    }
    return pedido;
  }

  /** La cartera se pide si hay anticipo o queda deuda; el crédito, por lo que de verdad quede fiado. */
  private async funciones(
    { asignaciones }: EntregaPorRevisar,
    { pedido, porCobrar }: { pedido: PedidoPorEntregar; porCobrar: number },
  ) {
    const funciones = await this.dependencias.paraVender.funciones();
    const conCartera = porCobrar > 0 || pedido.pagadoEnCentavos > 0;
    if (conCartera && !funciones?.cartera) throw new CreditoNoDisponible('La cartera está apagada.');
    if (porCobrar > 0) this.exigirCredito(funciones, asignaciones);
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

  /** Lo cobrado al entregar entra al turno abierto de la caja del pedido; la venta directa no tiene turno. */
  private async turnoDe({ caja, pagos }: Cobro, funciones: FuncionesDeLaEmpresa | null): Promise<string | null> {
    if (caja.esDirecta || pagos.length === 0) return null;
    if (!funciones?.caja) {
      throw new FuncionApagada(
        'Este pedido se tomó con turno y la caja está apagada: para cobrarlo hay que encenderla y abrir un turno.',
      );
    }
    const turnoId = await this.dependencias.paraVender.turnoAbierto(caja.id.valor);
    if (!turnoId) throw new TurnoNoAbierto('La caja no tiene un turno abierto: ábralo para cobrar.');
    return turnoId;
  }

  private creditoDe(
    entrada: EntregaPorRevisar,
    { pedido, porCobrar }: { pedido: PedidoPorEntregar; porCobrar: number },
  ) {
    return this.resolutores.credito.revisar({
      operador: entrada.operador,
      asignaciones: entrada.asignaciones,
      clienteId: pedido.clienteId ?? '',
      porFinanciarEnCentavos: porCobrar,
      cajaId: pedido.cajaId,
      referencia: pedido.id,
      autorizacionId: entrada.solicitud.autorizacionDeLimiteId,
    });
  }

  private cobroDirectoDe({ operador, solicitud, fecha }: EntregaPorRevisar, { pedido, caja, pagos }: Cobro) {
    if (!caja.esDirecta || pagos.length === 0) return Promise.resolve(null);
    return this.resolutores.cobrosDirectos.resolver({
      ...{ operador, fecha, cajaId: pedido.cajaId, referencia: pedido.id },
      pagos: solicitud.pagos,
      montoEnCentavos: sumaDePagos(pagos),
      autorizacionId: solicitud.autorizacionDeCobroDirectoId ?? null,
    });
  }

  private async controla(
    operador: Operador,
    { pedido, funciones }: { pedido: PedidoPorEntregar; funciones: FuncionesDeLaEmpresa | null },
  ): Promise<boolean> {
    if (lineasConDescarga(pedido.lineas).length === 0) return false;
    const activo =
      funciones?.controlDeExistencias && (await this.dependencias.paraVender.inventariosContratados(operador.cuentaId));
    if (!activo) throw new RequiereInventarios('El pedido');
    return true;
  }
}

/** Al crédito y en mixto, lo que el anticipo y lo cobrado ahora no cubren. */
const porCobrarDe = (pedido: PedidoPorEntregar, cobrado: number): number =>
  pedido.condicion === 'contado' ? 0 : aCentavos(pedido.total) - pedido.pagadoEnCentavos - cobrado;

/** Con la caja encendida, lo que la venta directa recibe de un pedido ya tomado no entra a ningún arqueo (§24.3). */
const avisosDeCaja = (funciones: FuncionesDeLaEmpresa | null, cobroDirecto: CobroDirecto | null): string[] =>
  funciones?.caja && cobroDirecto ? [AVISO_DE_EFECTIVO_FUERA_DEL_TURNO] : [];
