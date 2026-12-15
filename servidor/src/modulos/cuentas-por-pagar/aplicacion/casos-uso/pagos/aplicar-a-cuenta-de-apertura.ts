import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ejecutarYPublicar } from '../ejecutar-y-publicar.js';
import { exigirSaldosConMovimientos, fechaDeLaApertura } from '../../../dominio/apertura-de-pagos.js';
import { exigirSoloSaldosInicialesEnLaApertura } from '../../../dominio/anulacion-de-pagos.js';
import { enLaApertura, type MonedaDelPago } from '../../../dominio/moneda-del-pago.js';
import { monedaDeLosCargos } from '../../../dominio/reglas-de-moneda-del-pago.js';
import { motivoValido } from '../../../dominio/ciclo-de-vida.js';
import { ChequeDeAperturaReferidoInvalido } from '../../../dominio/errores-de-cheque-de-apertura.js';
import { dtoDeFicha } from '../../dto/ficha-del-documento.dto.js';
import type { PagoDto } from '../../dto/registro-de-pago.dto.js';
import { RECURSO_DE_PAGOS } from './anulador-del-pago.js';
import { pedidoEnCentavos } from './comunes-del-registro.js';
import type { DependenciasDeRegistrarPago, LineaRevisada } from './dependencias-de-pagos.js';
import { GuardadorDelPago, type PagoYSusEventos } from './guardador-del-pago.js';
import type { PeticionDeApertura } from './peticion-de-pago.js';
import { RevisorDelPago, type PagoBloqueado } from './revisor-del-pago.js';

/** Se liquida al tipo del propio documento (no hay diferencial): la moneda del pago es la de los cargos, que es una sola. */
function monedaDeLaApertura(lineas: readonly LineaRevisada[]): MonedaDelPago {
  monedaDeLosCargos(lineas.map(({ fila }) => fila.documento.moneda));
  return enLaApertura(
    lineas.map(({ fila, montoCentavos }) => ({
      montoCentavos,
      moneda: fila.documento.moneda,
      tipoDeCambio: fila.documento.tipoDeCambio,
    })),
  );
}

/**
 * Da por pagados saldos iniciales sin dinero, con la cuenta de apertura (§5.3, `pagos.aplicar-a-apertura`): la excepción para lo
 * que ya estaba pagado antes de la fecha de inicio. Todos los cargos son saldos iniciales autorizados y en una contraseña
 * vigente. Con la carga abierta, la fecha es la de inicio y el saldo debe tener movimientos (si no, se corrige en Saldos
 * iniciales); con la carga cerrada es una corrección de error con la fecha elegida. No ordena nada a Bancos, no descuenta
 * retenciones (el saldo ya viene neto) y no cuenta para la bancarización. Audita `ajustar` con las fichas de los cargos
 * antes del pago y el motivo, en la misma transacción.
 */
export class AplicarACuentaDeApertura {
  private readonly revisor: RevisorDelPago;
  private readonly guardador: GuardadorDelPago;

  constructor(private readonly dependencias: DependenciasDeRegistrarPago) {
    this.revisor = new RevisorDelPago(dependencias);
    this.guardador = new GuardadorDelPago(dependencias);
  }

  /**
   * @throws MotivoInvalido, MonedasMezcladasEnElPago, SoloSaldosIniciales, CorrijaElSaldoInicial, FechaDeAperturaInvalida y los de cargos y montos del
   * pago (cargos fuera de la contraseña o sin autorizar, monto mayor que el saldo).
   */
  async ejecutar(operador: Operador, pedido: PeticionDeApertura): Promise<PagoDto> {
    const motivo = motivoValido(pedido.motivo);
    const { dto } = await ejecutarYPublicar(this.dependencias, operador, {
      trabajo: () => this.aplicar(operador, { ...pedido, motivo }),
      eventos: ({ eventos }) => eventos,
    });
    return dto;
  }

  private async aplicar(operador: Operador, pedido: PeticionDeApertura): Promise<PagoYSusEventos> {
    const { cargaInicial, reloj } = this.dependencias;
    await this.exigirReferidoValido(pedido.chequeDeAperturaReferidoId);
    const { lineas } = pedidoEnCentavos(pedido);
    const { fechaDeInicio, cerrada } = await cargaInicial.obtener(operador);
    const previas = await this.revisor.revisar(pedido.proveedorId, lineas);
    exigirSoloSaldosInicialesEnLaApertura(
      { forma: 'cuenta_de_apertura' },
      previas.map(({ fila }) => fila.documento.origen),
    );
    const hoy = await reloj.hoy(operador);
    const fecha = fechaDeLaApertura({ cargaCerrada: cerrada, fechaDeInicio, fecha: pedido.fecha, hoy });
    const bloqueado = await this.revisor.bloquearYRevisar(pedido.proveedorId, lineas, previas);
    if (!cerrada) exigirSaldosConMovimientos(bloqueado.lineas.map(({ fila }) => fila));
    const beneficiario = bloqueado.lineas[0]!.fila.libro.proveedorNombre;
    const por = { pedido, pagoId: crypto.randomUUID(), fecha, hoy, beneficiario, movimiento: null, bloqueado };
    const moneda = monedaDeLaApertura(bloqueado.lineas);
    const guardado = await this.guardador.guardar(operador, {
      ...por,
      ...{ diferencias: [], fechaDeInicio, conCargaCerrada: cerrada, moneda },
    });
    await this.auditar(guardado.dto.id, { bloqueado, motivo: pedido.motivo });
    return guardado;
  }

  /** La referencia es solo informativa, pero debe ser un cheque en circulación vigente de esta empresa (RLS lo limita). */
  private async exigirReferidoValido(movimientoId: string | null | undefined): Promise<void> {
    if (!movimientoId) return;
    if (!(await this.dependencias.chequesDeApertura.esEnCirculacionVigente(movimientoId))) {
      throw new ChequeDeAperturaReferidoInvalido();
    }
  }

  /** Dar por pagada una deuda sin dinero se audita como `ajustar`, con los cargos como estaban (como el ajuste de U13). */
  private auditar(pagoId: string, { bloqueado, motivo }: { bloqueado: PagoBloqueado; motivo: string }): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PAGOS,
      registroId: pagoId,
      accion: 'ajustar',
      anterior: [...bloqueado.guardados.values()].map(dtoDeFicha),
      motivo,
    });
  }
}
