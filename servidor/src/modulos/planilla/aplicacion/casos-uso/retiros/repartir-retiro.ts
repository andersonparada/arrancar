import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CustodioSinAlcance } from '../../../dominio/pagos/errores-de-pago.js';
import { avisosDeBancarizacion } from '../../../dominio/pagos/avisos-de-pago.js';
import {
  exigirPagoDesdeElRetiro,
  exigirRetiroAbierto,
  exigirSaldoParaRepartir,
} from '../../../dominio/pagos/reglas-de-retiro.js';
import type { ReciboPorPagar, RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { totalDeLosRecibos } from '../../../dominio/pagos/reglas-de-pago.js';
import type { PagoDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { armarElPago, reservarElPago } from '../pagos/armado-del-pago.js';
import {
  ejecutarUnaVezEnPagos,
  exigirMontosParaPagar,
  fechaDeOperacion,
  retiroParaModificar,
  type DependenciasDePagos,
} from '../pagos/dependencias-de-pagos.js';
import { conAvisoDeAproboYPaga, dejarRastroDeAproboYPaga, exigirQuienAproboNoPaga } from '../pagos/doble-control.js';
import { avisosDelDiaDeEntrega, exigirDiaDeEntrega, type DiaDelPago } from '../pagos/dia-de-entrega.js';
import { fichaDelPagoPorId } from '../pagos/ficha-del-pago.js';
import { RegistradorDePagos } from '../pagos/registrador-de-pagos.js';
import { DesgloseDelRetiro } from './desglose-del-retiro.js';

export interface SolicitudDeReparto {
  /** Con ella, reintentar el mismo pedido devuelve lo ya hecho en vez de repetirlo (§11). */
  claveDeIdempotencia?: string | undefined;
  reciboIds: string[];
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
}

/**
 * Reparte el efectivo de un retiro abierto entre recibos aprobados (P-4): deja un pago de forma `efectivo` con el neto de
 * cada recibo (lo calcula el servidor, S16) y no deja repartir más de lo retirado (el retiro se bloquea). El efectivo
 * se entrega después, recibo por recibo, y solo lo marca el custodio. Vuelve a fijar el reparto por concepto del
 * movimiento y avisa de la bancarización (C8). Audita `pagar` y publica `planilla.pago_registrado`.
 */
export class RepartirRetiro {
  private readonly registrador: RegistradorDePagos;
  private readonly desglose: DesgloseDelRetiro;

  constructor(private readonly dependencias: DependenciasDePagos) {
    this.registrador = new RegistradorDePagos(dependencias);
    this.desglose = new DesgloseDelRetiro(dependencias);
  }

  /**
   * @throws MontosSinPermiso, RecursoNoEncontrado, RetiroNoAbierto, RetiroSinSaldo, CustodioSinAlcance, FechaDePagoInvalida,
   *   PagoAnteriorAlRetiro, PeriodoContableCerrado, RecibosDelPagoInvalidos, ReciboYaPagado, ReciboNoPagable y QuienAproboNoPaga.
   */
  ejecutar(
    operador: Operador,
    datos: { retiroId: string; solicitud: SolicitudDeReparto; vista: VistaDeMontos },
  ): Promise<PagoDto> {
    exigirMontosParaPagar(datos.vista);
    const { retiroId, solicitud, vista } = datos;
    return ejecutarUnaVezEnPagos(
      this.dependencias,
      { operador, clave: solicitud.claveDeIdempotencia, operacion: `repartir_retiro:${retiroId}` },
      async () => {
        const retiro = await retiroParaModificar(this.dependencias.retiros, retiroId);
        exigirRetiroAbierto(retiro);
        const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
        const recibos = await this.registrador.recibosPagables(solicitud.reciboIds);
        const dia = { reciboIds: solicitud.reciboIds, dia: fecha };
        await this.exigirQueSePuedaRepartir(retiro, { recibos, dia });
        const aviso = await this.exigirDobleControl(operador, { retiro, recibos, fecha });
        const pago = await this.repartir(operador, { retiro, recibos, fecha });
        await dejarRastroDeAproboYPaga(this.dependencias, { pagoId: pago.id, aviso });
        const delDia = await avisosDelDiaDeEntrega(this.dependencias, { operador, ...dia });
        const avisos = conAvisoDeAproboYPaga([...delDia, ...(await this.avisos(recibos, fecha))], aviso);
        return fichaDelPagoPorId(this.dependencias, pago.id, { vista, avisos });
      },
    );
  }

  private async exigirQueSePuedaRepartir(
    retiro: RetiroDePlanilla,
    { recibos, dia }: { recibos: ReciboPorPagar[]; dia: DiaDelPago },
  ): Promise<void> {
    await exigirDiaDeEntrega(this.dependencias, dia);
    exigirPagoDesdeElRetiro(retiro, dia.dia);
    await this.exigirCustodioConAlcance(retiro, recibos);
    await this.exigirSaldo(retiro, recibos);
  }

  /** Si el custodio no ve algún recibo, nadie más puede marcarlo (S14) y el retiro no se liquidaría nunca. */
  private async exigirCustodioConAlcance(retiro: RetiroDePlanilla, recibos: ReciboPorPagar[]): Promise<void> {
    const reciboIds = recibos.map(({ reciboId }) => reciboId);
    const puede =
      retiro.custodioUsuarioId !== null &&
      (await this.dependencias.custodios.puedeEntregar(retiro.custodioUsuarioId, reciboIds));
    if (!puede) throw new CustodioSinAlcance();
  }

  private async exigirSaldo(retiro: RetiroDePlanilla, recibos: ReciboPorPagar[]): Promise<void> {
    exigirSaldoParaRepartir(retiro, {
      repartidoCentavos: await this.dependencias.consultas.repartidoDelRetiro(retiro.id),
      nuevoCentavos: totalDeLosRecibos(recibos),
    });
  }

  /** El retiro no pasó por la aprobación de Bancos: quien reparte no puede haber aprobado esas planillas (S16); si no aplica, se avisa y se deja rastro. */
  private async exigirDobleControl(
    operador: Operador,
    datos: { retiro: RetiroDePlanilla; recibos: ReciboPorPagar[]; fecha: string },
  ) {
    const { retiro, recibos, fecha } = datos;
    const decision = await this.dependencias.bancos.evaluarAprobacion(operador, {
      tipo: retiro.forma,
      beneficiario: retiro.custodio,
      montoCentavos: retiro.montoCentavos,
      fecha,
      excluirMovimientoId: retiro.movimientoId,
    });
    return exigirQuienAproboNoPaga(this.dependencias, { operador, recibos, decision });
  }

  private async repartir(
    operador: Operador,
    datos: { retiro: RetiroDePlanilla; recibos: ReciboPorPagar[]; fecha: string },
  ) {
    const { retiro, recibos, fecha } = datos;
    const reservado = await reservarElPago(this.dependencias, fecha);
    const pago = await armarElPago(this.dependencias, {
      reservado,
      recibos,
      pago: { forma: 'efectivo', fecha, retiroId: retiro.id },
    });
    await this.registrador.guardar(operador, pago);
    await this.desglose.fijar(operador, retiro);
    return pago;
  }

  private async avisos(recibos: ReciboPorPagar[], fecha: string) {
    const umbral = await this.dependencias.politicas.umbralDeBancarizacion(fecha);
    const montos = recibos.map((r) => ({ nombre: r.nombreDelTrabajador, montoCentavos: r.netoCentavos }));
    return avisosDeBancarizacion(montos, umbral);
  }
}
