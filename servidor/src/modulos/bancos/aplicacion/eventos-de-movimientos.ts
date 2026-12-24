import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import type { CausaDeEliminacion } from '../../core/contratos/bancos-movimientos.contratos.js';
import type { FormaDeAnulacion } from '../../core/contratos/bancos.contratos.js';
import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import { aCentavos } from '../dominio/centavos.js';
import {
  ChequePosfechadoAnulado,
  MovimientoAnulado,
  MovimientoCorregido,
  MovimientoEliminado,
  MovimientoReclasificado,
  MovimientoRegistrado,
  TransferenciaAnulada,
  TransferenciaRegistrada,
} from '../dominio/eventos-de-bancos.js';
import { ArmadorDeDatosDeEventos, marcadaParaCuentasPorPagar } from './armador-de-datos-de-eventos.js';
import type { ConceptosDeMovimientos } from './conceptos-de-movimientos.js';
import type { MovimientoDto } from './dto/movimiento.dto.js';
import type { TransferenciaDto } from './dto/transferencia.dto.js';

/** Cómo terminó una anulación: la fecha contable, el inverso si lo hubo y el motivo. */
export interface DetalleDeAnulacion {
  forma: FormaDeAnulacion;
  fecha: string;
  inversoId: string | null;
  motivo: string;
}

/** La transferencia con sus dos notas, tal como estaban al momento del hecho. */
export interface TransferenciaConNotas {
  transferencia: TransferenciaDto;
  origen: MovimientoDto;
  destino: MovimientoDto;
}

/** De la carga inicial y sin módulo dueño: lo de Cuentas por pagar lo contabiliza ese módulo. */
const esPosfechadoSinOrigen = ({ parteDeApertura, moduloDeOrigen, moneda }: MovimientoDto): boolean =>
  parteDeApertura === 'cheque_posfechado' && moduloDeOrigen === null && moneda === MONEDA_BASE;

/**
 * Publica a Contabilidad los eventos de movimientos de Bancos (diseño §4.3), dentro de la transacción de quien los
 * causa. Solo los movimientos **sin origen**: lo de otro módulo lo contabiliza ese módulo, y la carga inicial y el
 * saldo inicial no publican (los da la pregunta de saldos).
 */
export class EventosDeMovimientos {
  private readonly armador: ArmadorDeDatosDeEventos;

  constructor(
    private readonly publicador: PublicadorEventos,
    conceptos: ConceptosDeMovimientos,
    private readonly reloj: Reloj,
  ) {
    this.armador = new ArmadorDeDatosDeEventos(conceptos);
  }

  /**
   * Si Bancos publica el evento de este movimiento: sin origen, fuera de la carga inicial, no el saldo inicial y en
   * quetzales. Los eventos aún no llevan moneda, tipo ni equivalente: lo de una cuenta en moneda extranjera no se
   * publica hasta que Contabilidad lo contabilice en multimoneda (MM-E), para no asentar dólares como quetzales.
   */
  aplica(movimiento: Pick<MovimientoDto, 'moduloDeOrigen' | 'parteDeApertura' | 'saldoInicial' | 'moneda'>): boolean {
    return (
      movimiento.moduloDeOrigen === null &&
      movimiento.parteDeApertura === null &&
      !movimiento.saldoInicial &&
      movimiento.moneda === MONEDA_BASE
    );
  }

  /** Si es una transferencia entre cuentas en quetzales; la de divisas espera a MM-E (ver `aplica`). */
  enQuetzales({ monedaOrigen, monedaDestino }: TransferenciaDto): boolean {
    return monedaOrigen === MONEDA_BASE && monedaDestino === MONEDA_BASE;
  }

  async registrado(operador: Operador, movimiento: MovimientoDto): Promise<void> {
    if (!this.aplica(movimiento)) return;
    const datos = await this.armador.movimiento(operador.empresaId, movimiento);
    await this.publicador.publicar([new MovimientoRegistrado(datos)]);
  }

  async anulado(operador: Operador, original: MovimientoDto, detalle: DetalleDeAnulacion): Promise<void> {
    if (esPosfechadoSinOrigen(original)) return this.posfechadoAnulado(operador, original, detalle);
    if (!this.aplica(original)) return;
    const evento = new MovimientoAnulado({
      empresaId: operador.empresaId,
      movimientoId: original.id,
      cuentaBancariaId: original.cuentaBancariaId,
      forma: detalle.forma,
      fecha: detalle.fecha,
      fechaOriginal: original.fecha,
      montoCentavos: aCentavos(original.monto),
      inversoId: detalle.inversoId,
      motivo: detalle.motivo,
    });
    await this.publicador.publicar([evento]);
  }

  private async posfechadoAnulado(
    operador: Operador,
    cheque: MovimientoDto,
    { forma, fecha }: DetalleDeAnulacion,
  ): Promise<void> {
    const evento = new ChequePosfechadoAnulado({
      empresaId: operador.empresaId,
      movimientoId: cheque.id,
      cuentaBancariaId: cheque.cuentaBancariaId,
      forma,
      fecha,
      fechaOriginal: cheque.fecha,
      montoCentavos: aCentavos(cheque.monto),
    });
    await this.publicador.publicar([evento]);
  }

  /** Anula la transferencia con sus dos inversos; la fecha es la de los inversos. */
  async transferenciaAnulada(
    operador: Operador,
    { transferencia }: Pick<TransferenciaConNotas, 'transferencia'>,
    detalle: { fecha: string; inversoOrigenId: string; inversoDestinoId: string; motivo: string },
  ): Promise<void> {
    if (!this.enQuetzales(transferencia)) return;
    const evento = new TransferenciaAnulada({
      empresaId: operador.empresaId,
      transferenciaId: transferencia.id,
      forma: 'con_inverso',
      fecha: detalle.fecha,
      fechaOriginal: transferencia.fecha,
      montoCentavos: aCentavos(transferencia.monto),
      cuentaOrigenId: transferencia.cuentaOrigenId,
      cuentaDestinoId: transferencia.cuentaDestinoId,
      movimientoOrigenId: transferencia.movimientoOrigenId,
      movimientoDestinoId: transferencia.movimientoDestinoId,
      inversoOrigenId: detalle.inversoOrigenId,
      inversoDestinoId: detalle.inversoDestinoId,
      motivo: detalle.motivo,
    });
    await this.publicador.publicar([evento]);
  }

  async transferenciaRegistrada(operador: Operador, { transferencia, origen, destino }: TransferenciaConNotas) {
    if (!this.enQuetzales(transferencia)) return;
    const pata = async (nota: MovimientoDto) => ({
      cuentaBancariaId: nota.cuentaBancariaId,
      movimientoId: nota.id,
      concepto: await this.armador.concepto(nota.conceptoId, aCentavos(nota.monto)),
    });
    const evento = new TransferenciaRegistrada({
      empresaId: operador.empresaId,
      transferenciaId: transferencia.id,
      numero: transferencia.numero,
      fecha: transferencia.fecha,
      montoCentavos: aCentavos(transferencia.monto),
      origen: await pata(origen),
      destino: await pata(destino),
    });
    await this.publicador.publicar([evento]);
  }

  /** Una nota limpia que se elimina, un cheque que se blanquea o una de las dos notas de una transferencia eliminada. */
  async eliminado(
    operador: Operador,
    movimiento: MovimientoDto,
    detalle: { causa: CausaDeEliminacion; motivo: string },
  ): Promise<void> {
    if (!this.aplica(movimiento)) return;
    const evento = new MovimientoEliminado({
      empresaId: operador.empresaId,
      movimientoId: movimiento.id,
      cuentaBancariaId: movimiento.cuentaBancariaId,
      fechaOriginal: movimiento.fecha,
      montoCentavos: aCentavos(movimiento.monto),
      causa: detalle.causa,
      transferenciaId: movimiento.transferenciaId,
      motivo: detalle.motivo,
    });
    await this.publicador.publicar([evento]);
  }

  async corregido(operador: Operador, antes: MovimientoDto, despues: MovimientoDto): Promise<void> {
    if (!this.aplica(antes)) return;
    const evento = new MovimientoCorregido({
      empresaId: operador.empresaId,
      movimientoId: antes.id,
      antes: await this.armador.movimiento(operador.empresaId, antes),
      despues: await this.armador.movimiento(operador.empresaId, despues),
    });
    await this.publicador.publicar([evento]);
  }

  /** Cambió el concepto: la fecha contable del cambio es hoy. */
  async reclasificado(operador: Operador, antes: MovimientoDto, despues: MovimientoDto): Promise<void> {
    if (!this.aplica(antes)) return;
    const evento = new MovimientoReclasificado({
      empresaId: operador.empresaId,
      movimientoId: antes.id,
      cuentaBancariaId: antes.cuentaBancariaId,
      tipo: antes.tipo,
      fecha: await this.reloj.hoy(operador),
      fechaOriginal: antes.fecha,
      montoCentavos: aCentavos(antes.monto),
      conceptosAntes: await this.armador.conceptosDe(antes),
      conceptosDespues: await this.armador.conceptosDe(despues),
      marcadoAntes: marcadaParaCuentasPorPagar(antes),
      marcadoDespues: marcadaParaCuentasPorPagar(despues),
      revertido: antes.revertidoEn !== null,
      ...(antes.terceroId ? { terceroAntes: antes.terceroId } : {}),
      ...(despues.terceroId ? { terceroDespues: despues.terceroId } : {}),
    });
    await this.publicador.publicar([evento]);
  }

  /** Hoy en la zona de la empresa: la fecha contable de una anulación sin inverso. */
  hoy(operador: Operador): Promise<string> {
    return this.reloj.hoy(operador);
  }
}
