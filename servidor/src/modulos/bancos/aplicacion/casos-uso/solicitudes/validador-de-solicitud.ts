import { cuentaEsTarjeta } from '../../cuenta-de-tarjeta.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Concepto } from '../../../dominio/concepto.js';
import { ChequeraInactiva, CuentaBancariaInactiva } from '../../../dominio/errores.js';
import { TransferenciaEntreMonedasNoSeSolicita } from '../../../dominio/errores-de-moneda.js';
import type { DatosDeSolicitud } from '../../../dominio/solicitud.js';
import { ConceptosDeTransferencia } from '../../conceptos-de-transferencia.js';
import type { PedidoDeSolicitud } from '../../dto/solicitud.dto.js';
import type { DependenciasDeSolicitudes } from './dependencias-de-solicitudes.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

/** Los datos de la solicitud ya revisados, y si su concepto pide aprobación (solo cuenta en la nota de débito). */
export interface SolicitudValidada {
  datos: DatosDeSolicitud;
  pideElConcepto: boolean;
}

const SIN_LO_DEL_CHEQUE = { chequeraId: null, noNegociable: false, paraAbonoEnCuenta: false };

/**
 * Revisa lo mismo que revisa registrar el cheque, la nota o la transferencia, salvo los fondos y el número: cuentas y
 * chequera activas, concepto elegible, y las reglas de la cuenta sobre la fecha (mes conciliado, inicio de la empresa).
 */
export class ValidadorDeSolicitud {
  constructor(private readonly dependencias: DependenciasDeSolicitudes) {}

  /**
   * @throws RecursoNoEncontrado si algo que se eligió no existe o es ajeno.
   * @throws ChequeraInactiva o CuentaBancariaInactiva si no se puede usar.
   * @throws ConceptoObligatorio, ConceptoDeSistemaNoSeElige, ConceptoReservadoPorSuModulo, ConceptoInactivo o
   *   ConceptoIncompatible si el concepto no sirve; MesConciliado o MovimientoAntesDeLaFechaDeInicio por la fecha.
   */
  validar(operador: Operador, pedido: PedidoDeSolicitud): Promise<SolicitudValidada> {
    if (pedido.tipo === 'cheque') return this.cheque(operador, pedido);
    if (pedido.tipo === 'nota_de_debito') return this.nota(operador, pedido);
    return this.transferencia(operador, pedido);
  }

  private async cheque(operador: Operador, pedido: PedidoDeSolicitud & { tipo: 'cheque' }): Promise<SolicitudValidada> {
    const chequera = await this.dependencias.repositorioChequeras.buscar(Identificador.desde(pedido.chequeraId));
    if (!chequera) throw new RecursoNoEncontrado('La chequera');
    if (!chequera.estaActiva) throw new ChequeraInactiva();
    const { cuentaBancariaId } = chequera.instantanea();
    await this.exigirCuentasActivas([cuentaBancariaId]);
    await this.elegirConcepto(operador, pedido.conceptoId, { tipo: 'cheque', cuentaBancariaId });
    await this.revisarLaFecha(operador, cuentaBancariaId, pedido.fecha);
    await this.dependencias.terceros.exigirElegible(pedido.terceroId);
    const { tipo, fecha, monto, beneficiario, referencia, observaciones, noNegociable, paraAbonoEnCuenta } = pedido;
    const datos = { tipo, fecha, monto, beneficiario, referencia, observaciones, noNegociable, paraAbonoEnCuenta };
    return {
      datos: {
        ...datos,
        cuentaBancariaId,
        cuentaDestinoId: null,
        chequeraId: pedido.chequeraId,
        conceptoId: pedido.conceptoId,
        terceroId: pedido.terceroId ?? null,
      },
      pideElConcepto: true,
    };
  }

  private async nota(
    operador: Operador,
    pedido: PedidoDeSolicitud & { tipo: 'nota_de_debito' },
  ): Promise<SolicitudValidada> {
    const { cuentaBancariaId, conceptoId, tipo, fecha, monto, beneficiario, referencia, observaciones } = pedido;
    await this.exigirCuentasActivas([cuentaBancariaId]);
    const { pideAprobacion } = (
      await this.elegirConcepto(operador, conceptoId, { tipo: 'debito', cuentaBancariaId })
    ).instantanea();
    await this.revisarLaFecha(operador, cuentaBancariaId, fecha);
    await this.dependencias.terceros.exigirElegible(pedido.terceroId);
    const terceroId = pedido.terceroId ?? null;
    const datos = { tipo, fecha, monto, beneficiario, referencia, observaciones, cuentaBancariaId, conceptoId };
    return {
      datos: { ...datos, terceroId, cuentaDestinoId: null, ...SIN_LO_DEL_CHEQUE },
      pideElConcepto: pideAprobacion,
    };
  }

  private async transferencia(
    operador: Operador,
    pedido: PedidoDeSolicitud & { tipo: 'transferencia' },
  ): Promise<SolicitudValidada> {
    const { cuentaOrigenId, cuentaDestinoId, tipo, fecha, monto, referencia, observaciones } = pedido;
    await this.exigirCuentasActivas([cuentaOrigenId, cuentaDestinoId]);
    await this.exigirMismaMoneda(cuentaOrigenId, cuentaDestinoId);
    await this.revisarLaFecha(operador, cuentaOrigenId, fecha);
    await this.revisarLaFecha(operador, cuentaDestinoId, fecha);
    const conceptos = await new ConceptosDeTransferencia(this.dependencias).resolver(operador, pedido);
    const datos = { tipo, fecha, monto, referencia, observaciones, cuentaDestinoId };
    const conceptoId = conceptos.deLaTransferencia;
    const propios = { cuentaBancariaId: cuentaOrigenId, beneficiario: null, terceroId: null, conceptoId };
    return { datos: { ...datos, ...propios, ...SIN_LO_DEL_CHEQUE }, pideElConcepto: true };
  }

  private async elegirConcepto(
    operador: Operador,
    conceptoId: string,
    { tipo, cuentaBancariaId }: { tipo: 'cheque' | 'debito'; cuentaBancariaId: string },
  ): Promise<Concepto> {
    const modulosActivos = await this.dependencias.modulosDeOrigen.activos(operador);
    const esTarjeta = await cuentaEsTarjeta(this.dependencias.consultasMovimientos, cuentaBancariaId);
    return this.dependencias.conceptos.elegido(conceptoId, tipo, { modulosActivos, esTarjeta });
  }

  /** La solicitud no lleva lo que entra al destino ni la confirmación del tipo de cambio: sin ellos no se podría ejecutar. */
  private async exigirMismaMoneda(origenId: string, destinoId: string): Promise<void> {
    const { consultasMovimientos } = this.dependencias;
    const origen = await consultasMovimientos.perfilDe(origenId);
    const destino = await consultasMovimientos.perfilDe(destinoId);
    if (origen.moneda !== destino.moneda) throw new TransferenciaEntreMonedasNoSeSolicita();
  }

  private async exigirCuentasActivas(cuentas: string[]): Promise<void> {
    const activas = await unoPorUno(cuentas, (id) => this.dependencias.consultasMovimientos.cuentaEstaActiva(id));
    if (activas.includes(false)) throw new CuentaBancariaInactiva();
  }

  /** Sin tocar el saldo (los fondos se revisan al aprobar): solo el mes conciliado y el inicio de la empresa. */
  private revisarLaFecha(operador: Operador, cuentaBancariaId: string, fecha: string): Promise<void> {
    return this.dependencias.reglas.revisar(operador, {
      cuentaBancariaId,
      queda: { fecha, saldoInicial: false },
      fechas: [fecha],
      diferencia: 0,
    });
  }
}
