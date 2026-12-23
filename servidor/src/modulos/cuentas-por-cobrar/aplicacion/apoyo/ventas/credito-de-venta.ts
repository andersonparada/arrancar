import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { LimiteDeCreditoExcedido } from '../../../dominio/errores-de-credito.js';
import { excedeElLimite } from '../../../dominio/limite-de-credito.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import { tienePermiso } from '../../tiene-permiso.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import type { DependenciasDeCarteraDeVenta } from './dependencias-de-cartera-de-venta.js';
import type { LimiteExcedido, QuienPermite } from './venta-preparada.js';

export const PERMISO_EXCEDER_LIMITE = 'cuentas-por-cobrar.ventas.exceder-limite';
const AVISO_DE_LIMITE = 'El cliente queda por encima de su límite de crédito.';
const AVISO_DE_LIMITE_DEL_PEDIDO =
  'Al entregar este pedido el cliente pasaría su límite de crédito: ese día se decidirá si se le fía.';

export interface CreditoPorRevisar {
  operador: Operador;
  asignaciones: AsignacionesDelUsuario;
  clienteId: string;
  porFinanciarEnCentavos: number;
  cajaId: string;
  /** Lo que liga la autorización: la clave al registrar, la venta al entregar. */
  referencia: string;
  autorizacionId: string | null;
}

export interface CreditoRevisado {
  avisos: string[];
  limiteExcedido: LimiteExcedido | null;
}

const SIN_REPAROS: CreditoRevisado = { avisos: [], limiteExcedido: null };

interface SituacionDelCliente {
  saldoCentavos: number;
  limiteCentavos: number;
}

/**
 * El límite de crédito del cliente (§6.5, VJ-P7): según la empresa se avisa, pide a quien tenga el permiso (o su
 * autorización) o bloquea. Un pedido que todavía no es deuda solo avisa.
 */
export class CreditoDeVenta {
  constructor(
    private readonly dependencias: {
      cartera: DependenciasDeCarteraDeVenta;
      controles: ConfiguracionDeControles;
    },
    private readonly autorizaciones: AutorizacionesDeVenta,
  ) {}

  /** @throws LimiteDeCreditoExcedido, AutorizacionRequerida o AutorizacionInvalida. */
  async revisar(pedido: CreditoPorRevisar): Promise<CreditoRevisado> {
    const excedida = await this.situacionExcedida(pedido);
    if (!excedida) return SIN_REPAROS;
    const { alExcederElLimiteDeCredito: modo } = await this.dependencias.controles.de(pedido.operador);
    if (modo === 'bloquear') {
      throw new LimiteDeCreditoExcedido('Con esta venta el cliente pasa su límite de crédito.');
    }
    const quien = modo === 'avisar' ? sinAutorizador() : await this.permitir(pedido);
    return { avisos: [AVISO_DE_LIMITE], limiteExcedido: rastro(pedido, excedida, { ...quien, modo }) };
  }

  /** Al tomar un pedido todavía no hay deuda: solo se avisa; se decide al entregarlo. */
  async avisarPorPedido(pedido: CreditoPorRevisar): Promise<CreditoRevisado> {
    const excedida = await this.situacionExcedida(pedido);
    return excedida ? { avisos: [AVISO_DE_LIMITE_DEL_PEDIDO], limiteExcedido: null } : SIN_REPAROS;
  }

  private async situacionExcedida(pedido: CreditoPorRevisar): Promise<SituacionDelCliente | null> {
    const { clienteId, porFinanciarEnCentavos } = pedido;
    if (porFinanciarEnCentavos <= 0) return null;
    const { ventas, saldos, condiciones } = this.dependencias.cartera;
    await ventas.bloquearCredito(clienteId);
    const { limiteCentavos } = await condiciones.de(clienteId);
    const saldoEnCentavos = await saldos.saldoCentavos(clienteId);
    const situacion = { saldoEnCentavos, porFinanciarEnCentavos, limiteEnCentavos: limiteCentavos };
    if (limiteCentavos === null || !excedeElLimite(situacion)) return null;
    return { saldoCentavos: saldoEnCentavos, limiteCentavos };
  }

  private async permitir(pedido: CreditoPorRevisar): Promise<QuienPermite> {
    const { operador, asignaciones, autorizacionId } = pedido;
    if (tienePermiso(asignaciones, PERMISO_EXCEDER_LIMITE)) {
      return { autorizadoPor: operador.usuarioId, autoaprobado: false };
    }
    if (!autorizacionId) {
      throw new LimiteDeCreditoExcedido('El cliente pasa su límite de crédito: pida la autorización de un encargado.', {
        autorizable: true,
      });
    }
    const consumida = await this.autorizaciones.gastar(operador, {
      autorizacionId,
      operacion: {
        accion: 'exceder_limite',
        cajaId: pedido.cajaId,
        referencia: pedido.referencia,
        montoEnCentavos: pedido.porFinanciarEnCentavos,
      },
    });
    return { autorizadoPor: consumida.autorizadaPor, autoaprobado: consumida.autoaprobada };
  }
}

const sinAutorizador = (): QuienPermite => ({ autorizadoPor: null, autoaprobado: false });

/** Lo que la auditoría guarda de una deuda que pasó el límite (§14.2): del cliente, solo su id (S-26). */
function rastro(
  { clienteId, porFinanciarEnCentavos }: CreditoPorRevisar,
  { saldoCentavos, limiteCentavos }: SituacionDelCliente,
  quien: QuienPermite & { modo: string },
): LimiteExcedido {
  return {
    clienteId,
    limite: deCentavos(limiteCentavos),
    saldoAntes: deCentavos(saldoCentavos),
    montoFiado: deCentavos(porFinanciarEnCentavos),
    exceso: deCentavos(saldoCentavos + porFinanciarEnCentavos - limiteCentavos),
    ...quien,
  };
}
