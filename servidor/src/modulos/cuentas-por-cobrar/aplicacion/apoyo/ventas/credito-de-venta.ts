import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { LimiteDeCreditoExcedido } from '../../../dominio/errores-de-credito.js';
import { excedeElLimite } from '../../../dominio/limite-de-credito.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import { tienePermiso } from '../../tiene-permiso.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import type { DependenciasDeCarteraDeVenta } from './dependencias-de-cartera-de-venta.js';
import type { LimiteExcedido } from './venta-preparada.js';

export const PERMISO_EXCEDER_LIMITE = 'cuentas-por-cobrar.ventas.exceder-limite';
const AVISO_DE_LIMITE = 'El cliente queda por encima de su límite de crédito.';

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

/**
 * El límite de crédito del cliente (§6.5, VJ-P7): según la empresa se avisa, pide a quien tenga el permiso (o su
 * autorización) o bloquea.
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
    if (pedido.porFinanciarEnCentavos <= 0 || !(await this.seExcede(pedido))) {
      return { avisos: [], limiteExcedido: null };
    }
    const { alExcederElLimiteDeCredito } = await this.dependencias.controles.de(pedido.operador);
    if (alExcederElLimiteDeCredito === 'bloquear') {
      throw new LimiteDeCreditoExcedido('Con esta venta el cliente pasa su límite de crédito.');
    }
    const limiteExcedido = alExcederElLimiteDeCredito === 'avisar' ? sinAutorizador() : await this.permitir(pedido);
    return { avisos: [AVISO_DE_LIMITE], limiteExcedido };
  }

  private async seExcede({ clienteId, porFinanciarEnCentavos }: CreditoPorRevisar): Promise<boolean> {
    const { ventas, saldos, condiciones } = this.dependencias.cartera;
    await ventas.bloquearCredito(clienteId);
    const { limiteCentavos } = await condiciones.de(clienteId);
    const saldoEnCentavos = await saldos.saldoCentavos(clienteId);
    return excedeElLimite({ saldoEnCentavos, porFinanciarEnCentavos, limiteEnCentavos: limiteCentavos });
  }

  private async permitir(pedido: CreditoPorRevisar): Promise<LimiteExcedido> {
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

const sinAutorizador = (): LimiteExcedido => ({ autorizadoPor: null, autoaprobado: false });
