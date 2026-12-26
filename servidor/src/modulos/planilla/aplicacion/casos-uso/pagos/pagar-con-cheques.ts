import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import type { PagoDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { armarElPago, reservarElPago } from './armado-del-pago.js';
import {
  exigirBancos,
  ejecutarUnaVezEnPagos,
  exigirMontosParaPagar,
  fechaDeOperacion,
  type DependenciasDePagos,
} from './dependencias-de-pagos.js';
import { conAvisoDeAproboYPaga, dejarRastroDeAproboYPaga, exigirQuienAproboNoPaga } from './doble-control.js';
import { avisosDelDiaDeEntrega, exigirDiaDeEntrega } from './dia-de-entrega.js';
import { fichaDelPagoPorId } from './ficha-del-pago.js';
import { avisosDeBancos } from './pagar-por-transferencia.js';
import { RegistradorDePagos } from './registrador-de-pagos.js';

/** Un cheque de la chequera para un recibo; el siguiente cheque disponible si no se indica `chequeId`. */
export interface ChequeSolicitado {
  reciboId: string;
  chequeraId: string;
  chequeId?: string | null;
}

export interface SolicitudDeCheques {
  /** Con ella, reintentar el mismo pedido devuelve lo ya hecho en vez de repetirlo (§11). */
  claveDeIdempotencia?: string | undefined;
  cheques: ChequeSolicitado[];
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
}

/**
 * Paga cada recibo con su propio cheque de Bancos, a nombre de la persona y no negociable (concepto «Pago de planilla»),
 * y deja un pago por cheque. El monto de cada cheque es el neto del recibo (S16). Audita `pagar` y publica
 * `planilla.pago_registrado` por cada pago en la misma transacción; si Bancos rechaza uno, no queda ninguno.
 */
export class PagarConCheques {
  private readonly registrador: RegistradorDePagos;

  constructor(private readonly dependencias: DependenciasDePagos) {
    this.registrador = new RegistradorDePagos(dependencias);
  }

  /**
   * @throws MontosSinPermiso, RequiereBancos, FechaDePagoInvalida, PeriodoContableCerrado, RecibosDelPagoInvalidos,
   *   RecursoNoEncontrado, ReciboYaPagado, ReciboNoPagable, QuienAproboNoPaga y lo que rechace Bancos (chequera, saldo, mes conciliado).
   */
  ejecutar(operador: Operador, datos: { solicitud: SolicitudDeCheques; vista: VistaDeMontos }): Promise<PagoDto[]> {
    exigirMontosParaPagar(datos.vista);
    const { solicitud, vista } = datos;
    return ejecutarUnaVezEnPagos(
      this.dependencias,
      { operador, clave: solicitud.claveDeIdempotencia, operacion: 'pagar_cheques' },
      async () => {
        await exigirBancos(this.dependencias.bancos, operador);
        const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
        const reciboIds = solicitud.cheques.map(({ reciboId }) => reciboId);
        const recibos = await this.registrador.recibosPagables(reciboIds);
        await exigirDiaDeEntrega(this.dependencias, { reciboIds, dia: fecha });
        const resultado: PagoDto[] = [];
        for (const [indice, cheque] of solicitud.cheques.entries()) {
          const avisos = await this.pagarUno(operador, { cheque, recibo: recibos[indice]!, fecha });
          const adelantado = await avisosDelDiaDeEntrega(this.dependencias, {
            ...{ operador, dia: fecha, reciboIds: [cheque.reciboId] },
          });
          const todos = [...adelantado, ...avisos.avisos];
          resultado.push(await fichaDelPagoPorId(this.dependencias, avisos.pagoId, { vista, avisos: todos }));
        }
        return resultado;
      },
    );
  }

  private async pagarUno(
    operador: Operador,
    datos: { cheque: ChequeSolicitado; recibo: ReciboPorPagar; fecha: string },
  ) {
    const { consultas } = this.dependencias;
    const { cheque, recibo, fecha } = datos;
    const reservado = await reservarElPago(this.dependencias, fecha);
    const emitido = await this.emitir(operador, { cheque, recibo, fecha, documentoId: reservado.id });
    const pago = await armarElPago(
      { consultas },
      { reservado, recibos: [recibo], pago: { forma: 'cheque', fecha, movimientoId: emitido.movimientoId } },
    );
    await this.registrador.guardar(operador, pago);
    await dejarRastroDeAproboYPaga(this.dependencias, { pagoId: pago.id, aviso: emitido.aviso });
    return {
      pagoId: pago.id,
      avisos: conAvisoDeAproboYPaga(avisosDeBancos(emitido.avisos, emitido.aprobadores), emitido.aviso),
    };
  }

  /** El cheque a nombre de la persona, no negociable, y cuántos aprobadores pide Bancos. */
  private async emitir(
    operador: Operador,
    datos: { cheque: ChequeSolicitado; recibo: ReciboPorPagar; fecha: string; documentoId: string },
  ) {
    const { bancos } = this.dependencias;
    const { cheque, recibo, fecha, documentoId } = datos;
    const orden = { beneficiario: recibo.nombreDelTrabajador, montoCentavos: recibo.netoCentavos, fecha };
    const decision = await bancos.evaluarAprobacion(operador, { ...orden, tipo: 'cheque' });
    const aviso = await exigirQuienAproboNoPaga(this.dependencias, { operador, recibos: [recibo], decision });
    const emitido = await bancos.emitirCheque(operador, {
      ...orden,
      documentoId,
      chequeraId: cheque.chequeraId,
      ...(cheque.chequeId ? { chequeId: cheque.chequeId } : {}),
      noNegociable: true,
      conceptos: [{ claveDeSistema: 'pago_de_planilla', montoCentavos: orden.montoCentavos }],
    });
    return { ...emitido, aprobadores: decision.aprobadores, aviso };
  }
}
