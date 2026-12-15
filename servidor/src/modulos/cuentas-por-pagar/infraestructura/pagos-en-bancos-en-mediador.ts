import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/bancos.contratos.js';
import type { MediosDePago, MonedaDelMovimiento } from '../../core/contratos/bancos.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  AnulacionDeMovimiento,
  AnulacionDelMovimiento,
  ChequeAEmitir,
  ChequeDeAperturaADesligar,
  ChequeDeAperturaALigar,
  DecisionDeAprobacionEnBancos,
  DesgloseDelMovimiento,
  MovimientoCreado,
  NotaDeCreditoARegistrar,
  MovimientosDePagos,
  NotaDeDebitoARegistrar,
  PagoPorEvaluar,
  PagosEnBancos,
} from '../aplicacion/puertos/puertos-de-pagos.js';

/** La moneda con que Bancos dejó el movimiento, tal como responde la orden. */
const monedaDelMovimiento = ({ moneda, tipoDeCambio, montoEnQuetzalesCentavos }: MonedaDelMovimiento) => ({
  moneda,
  tipoDeCambio,
  montoEnQuetzalesCentavos,
});

/** Las órdenes a Bancos van por el mediador: este módulo no importa nada del otro. */
export class PagosEnBancosEnMediador implements PagosEnBancos {
  /** La fecha del inverso no viene en la respuesta de Bancos: se lee de sus movimientos (puede no ser la que se pidió). */
  constructor(private readonly movimientos: Pick<MovimientosDePagos, 'fechaDe'>) {}

  medios(operador: Operador, fecha: string, opciones: { conTarjetas?: boolean } = {}): Promise<MediosDePago> {
    return mediador.enviar(operador, 'bancos.medios_de_pago', { fecha, ...opciones });
  }

  evaluarAprobacion(operador: Operador, pago: PagoPorEvaluar): Promise<DecisionDeAprobacionEnBancos> {
    return mediador.enviar(operador, 'bancos.evaluar_aprobacion', pago);
  }

  async emitirCheque(operador: Operador, { moneda, ...cheque }: ChequeAEmitir): Promise<MovimientoCreado> {
    const emitido = await mediador.enviar(operador, 'bancos.emitir_cheque_de_origen', { ...cheque, ...moneda });
    return {
      movimientoId: emitido.movimientoId,
      cuentaBancariaId: emitido.cuentaBancariaId,
      numero: emitido.numeroDeCheque,
      avisos: emitido.avisos,
      moneda: monedaDelMovimiento(emitido),
    };
  }

  registrarNotaDeDebito(operador: Operador, nota: NotaDeDebitoARegistrar): Promise<MovimientoCreado> {
    return this.registrarNota(operador, nota, 'debito');
  }

  registrarNotaDeCredito(operador: Operador, nota: NotaDeCreditoARegistrar): Promise<MovimientoCreado> {
    return this.registrarNota(operador, nota, 'credito');
  }

  private async registrarNota(
    operador: Operador,
    { moneda, ...nota }: NotaDeDebitoARegistrar,
    tipo: 'debito' | 'credito',
  ): Promise<MovimientoCreado> {
    const registrada = await mediador.enviar(operador, 'bancos.registrar_nota_de_origen', {
      ...nota,
      ...moneda,
      tipo,
    });
    return {
      movimientoId: registrada.movimientoId,
      cuentaBancariaId: nota.cuentaBancariaId,
      numero: registrada.numero,
      avisos: registrada.avisos,
      moneda: monedaDelMovimiento(registrada),
    };
  }

  async anularMovimiento(operador: Operador, anulacion: AnulacionDeMovimiento): Promise<AnulacionDelMovimiento> {
    const { forma, inversoId } = await mediador.enviar(operador, 'bancos.anular_movimiento_de_origen', anulacion);
    const fechaDelInverso = inversoId === null ? null : await this.movimientos.fechaDe(inversoId);
    return { forma, fechaDelInverso };
  }

  async ligarChequeDeApertura(operador: Operador, cheque: ChequeDeAperturaALigar) {
    const ligado = await mediador.enviar(operador, 'bancos.ligar_cheque_de_apertura', cheque);
    return {
      movimientoId: cheque.movimientoId,
      cuentaBancariaId: ligado.cuentaBancariaId,
      numero: ligado.numeroDeCheque,
      fecha: ligado.fecha,
      avisos: ligado.avisos,
    };
  }

  async desligarChequeDeApertura(operador: Operador, cheque: ChequeDeAperturaADesligar): Promise<void> {
    await mediador.enviar(operador, 'bancos.desligar_cheque_de_apertura', cheque);
  }

  async fijarDesglose(operador: Operador, { origen, movimientoId, conceptos }: DesgloseDelMovimiento): Promise<void> {
    await mediador.enviar(operador, 'bancos.fijar_desglose_de_conceptos', { movimientoId, origen, conceptos });
  }
}
