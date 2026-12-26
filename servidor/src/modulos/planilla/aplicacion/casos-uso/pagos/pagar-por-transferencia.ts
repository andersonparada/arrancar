import { numeroConAnio } from '../../../../core/compartido/dominio/numero-con-anio.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDeCuenta, type AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import { exigirCuentasCompletas, totalDeLosRecibos } from '../../../dominio/pagos/reglas-de-pago.js';
import type { PagoDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { CuentaBancariaDelTrabajador } from '../../puertos/puertos-de-pagos.js';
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
import { RegistradorDePagos } from './registrador-de-pagos.js';

export interface SolicitudDeTransferencia {
  /** Con ella, reintentar el mismo pedido devuelve lo ya hecho en vez de repetirlo (§11). */
  claveDeIdempotencia?: string | undefined;
  reciboIds: string[];
  cuentaBancariaId: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
  /** El número de la transferencia o del comprobante del banco. */
  referencia?: string | null;
}

/** El aviso de Bancos y el de la aprobación, para mostrarlos junto con los de la cuenta. */
export function avisosDeBancos(mensajes: readonly string[], aprobadores: number): AvisoDePago[] {
  const avisos = mensajes.map((detalle) => ({ codigo: 'aviso_de_bancos', detalle }));
  if (aprobadores > 0) avisos.push({ codigo: 'requiere_aprobacion_en_bancos', detalle: `${aprobadores}` });
  return avisos;
}

const beneficiarioDe = ({ numero, anio }: { numero: number; anio: number }): string =>
  `Planilla - pago ${numeroConAnio(numero, anio, '/')}`;

/**
 * Paga recibos aprobados con **una** nota de débito de Bancos por el total (concepto «Pago de planilla»), a la cuenta de
 * la empresa que se elija. El monto sale de los recibos, nunca del cuerpo de la solicitud (S16). Avisa, sin bloquear,
 * de las cuentas cambiadas hace poco o repetidas en otro trabajador (S1) y de si Bancos pedirá aprobación; si la pide, quien aprobó una de las planillas no paga (S16); si no la pide, avisa y deja rastro cuando quien paga aprobó alguna. Audita
 * `pagar` y publica `planilla.pago_registrado` en la misma transacción.
 */
export class PagarPorTransferencia {
  private readonly registrador: RegistradorDePagos;

  constructor(private readonly dependencias: DependenciasDePagos) {
    this.registrador = new RegistradorDePagos(dependencias);
  }

  /**
   * @throws MontosSinPermiso, RequiereBancos, FechaDePagoInvalida, PeriodoContableCerrado, RecibosDelPagoInvalidos,
   *   RecursoNoEncontrado, ReciboYaPagado, ReciboNoPagable, ReciboSinCuentaBancaria, QuienAproboNoPaga y lo que rechace Bancos.
   */
  ejecutar(operador: Operador, datos: { solicitud: SolicitudDeTransferencia; vista: VistaDeMontos }): Promise<PagoDto> {
    exigirMontosParaPagar(datos.vista);
    const { solicitud, vista } = datos;
    return ejecutarUnaVezEnPagos(
      this.dependencias,
      { operador, clave: solicitud.claveDeIdempotencia, operacion: 'pagar_transferencia' },
      async () => {
        await exigirBancos(this.dependencias.bancos, operador);
        const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
        const recibos = await this.registrador.recibosPagables(solicitud.reciboIds);
        const dia = { reciboIds: solicitud.reciboIds, dia: fecha };
        await exigirDiaDeEntrega(this.dependencias, dia);
        const cuentas = await this.cuentasCompletas(recibos);
        const antes = [
          ...(await avisosDelDiaDeEntrega(this.dependencias, { operador, ...dia })),
          ...(await this.avisosDeLaCuenta(operador, { cuentas, fecha })),
        ];
        const pagado = await this.pagar(operador, { solicitud, recibos, fecha });
        return fichaDelPagoPorId(this.dependencias, pagado.pagoId, {
          vista,
          avisos: [...antes, ...pagado.avisos],
        });
      },
    );
  }

  /** Sin la cuenta de cada persona no hay a dónde transferir. @throws ReciboSinCuentaBancaria */
  private async cuentasCompletas(recibos: ReciboPorPagar[]): Promise<CuentaBancariaDelTrabajador[]> {
    const todas = await this.dependencias.consultas.cuentasDe(recibos.map(({ trabajadorId }) => trabajadorId));
    return exigirCuentasCompletas(recibos, todas);
  }

  private async avisosDeLaCuenta(
    operador: Operador,
    datos: { cuentas: CuentaBancariaDelTrabajador[]; fecha: string },
  ): Promise<AvisoDePago[]> {
    const dias = await this.dependencias.politicas.diasDeCuentaReciente(operador);
    return avisosDeCuenta(datos.cuentas, { hoy: datos.fecha, dias });
  }

  private async pagar(
    operador: Operador,
    datos: { solicitud: SolicitudDeTransferencia; recibos: ReciboPorPagar[]; fecha: string },
  ): Promise<{ pagoId: string; avisos: AvisoDePago[] }> {
    const { consultas } = this.dependencias;
    const { solicitud, recibos, fecha } = datos;
    const reservado = await reservarElPago(this.dependencias, fecha);
    const nota = await this.ordenarLaNota(operador, {
      solicitud,
      recibos,
      reservado,
      montoCentavos: totalDeLosRecibos(recibos),
      fecha,
    });
    const pago = await armarElPago(
      { consultas },
      { reservado, recibos, pago: { forma: 'transferencia', fecha, movimientoId: nota.movimientoId } },
    );
    await this.registrador.guardar(operador, pago);
    await dejarRastroDeAproboYPaga(this.dependencias, { pagoId: pago.id, aviso: nota.aviso });
    return {
      pagoId: pago.id,
      avisos: conAvisoDeAproboYPaga(avisosDeBancos(nota.avisos, nota.aprobadores), nota.aviso),
    };
  }

  /** La nota de débito de todo el lote, a nombre de la planilla pagada, y cuántos aprobadores pide Bancos. */
  private async ordenarLaNota(
    operador: Operador,
    datos: {
      solicitud: SolicitudDeTransferencia;
      recibos: ReciboPorPagar[];
      reservado: { id: string; numero: number; anio: number };
      montoCentavos: number;
      fecha: string;
    },
  ) {
    const { bancos } = this.dependencias;
    const { solicitud, recibos, reservado, montoCentavos, fecha } = datos;
    const orden = { beneficiario: beneficiarioDe(reservado), montoCentavos, fecha };
    const decision = await bancos.evaluarAprobacion(operador, { ...orden, tipo: 'nota_de_debito' });
    const aviso = await exigirQuienAproboNoPaga(this.dependencias, { operador, recibos, decision });
    const nota = await bancos.registrarNota(operador, {
      ...orden,
      tipo: 'debito',
      cuentaBancariaId: solicitud.cuentaBancariaId,
      documentoId: reservado.id,
      conceptos: [{ claveDeSistema: 'pago_de_planilla', montoCentavos }],
      ...(solicitud.referencia ? { referencia: solicitud.referencia } : {}),
    });
    return { ...nota, aprobadores: decision.aprobadores, aviso };
  }
}
