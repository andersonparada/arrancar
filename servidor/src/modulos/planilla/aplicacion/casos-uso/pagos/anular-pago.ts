import type { AnulacionContable } from '../../../../core/contratos/planilla.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirPagoAnulable } from '../../../dominio/pagos/reglas-de-retiro.js';
import { exigirMotivoDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import type { PagoDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import type { PagoDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { DesgloseDelRetiro } from '../retiros/desglose-del-retiro.js';
import {
  exigirMontosParaPagar,
  fechaDeOperacion,
  pagoParaModificar,
  RECURSO_DE_PAGOS,
  retiroParaModificar,
  type DependenciasDePagos,
} from './dependencias-de-pagos.js';
import { exigirAlcanceCompletoDelPago } from './alcance-del-pago.js';
import { fichaDelPagoPorId, fichaParaAuditar } from './ficha-del-pago.js';
import { RegistradorDePagos } from './registrador-de-pagos.js';

export interface SolicitudDeAnulacionDePago {
  motivo: string;
  /** `AAAA-MM-DD`: la fecha contable de la anulación; hoy si falta. */
  fecha?: string | null;
}

/**
 * Anula un pago (`planilla.pagos.anular`): si salió por Bancos, ordena anular su cheque o nota (a la antigua o con
 * inverso; si Bancos lanza, nada cambia); si salió del dinero guardado, el efectivo vuelve allí y solo se anula con
 * fecha de hoy; si fue efectivo de un retiro, lo repartido vuelve al retiro. Los recibos
 * quedan pendientes y la planilla, aprobada otra vez. Audita `anular` con el pago como estaba y publica
 * `planilla.pago_anulado` en la misma transacción. Un pago de un retiro ya liquidado no se anula, ni el que incluye recibos que el usuario no ve.
 */
export class AnularPago {
  private readonly registrador: RegistradorDePagos;
  private readonly desglose: DesgloseDelRetiro;

  constructor(private readonly dependencias: DependenciasDePagos) {
    this.registrador = new RegistradorDePagos(dependencias);
    this.desglose = new DesgloseDelRetiro(dependencias);
  }

  /**
   * @throws MontosSinPermiso, MotivoDePagoInvalido, RecursoNoEncontrado, PagoFueraDeAlcance, PagoYaAnulado, PagoDeRetiroLiquidado,
   *   FechaDePagoInvalida, PeriodoContableCerrado y lo que rechace Bancos.
   */
  ejecutar(
    operador: Operador,
    datos: { pagoId: string; solicitud: SolicitudDeAnulacionDePago; vista: VistaDeMontos },
  ): Promise<PagoDto> {
    exigirMontosParaPagar(datos.vista);
    const motivo = exigirMotivoDePago(datos.solicitud.motivo);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const pago = await pagoParaModificar(this.dependencias.pagos, datos.pagoId);
      const solicitud = { motivo, fecha: datos.solicitud.fecha ?? null };
      return this.enLaTransaccion(operador, { pago, solicitud, vista: datos.vista });
    });
  }

  /** Anula un pago ya bloqueado, dentro de una transacción abierta (también al quedarse sin personas). */
  async enLaTransaccion(
    operador: Operador,
    { pago, solicitud, vista }: { pago: PagoDePlanilla; solicitud: SolicitudDeAnulacionDePago; vista: VistaDeMontos },
  ): Promise<PagoDto> {
    const { motivo } = solicitud;
    const retiro = pago.retiroId ? await retiroParaModificar(this.dependencias.retiros, pago.retiroId) : null;
    exigirPagoAnulable(pago, retiro);
    await exigirAlcanceCompletoDelPago(this.dependencias.consultas, pago);
    const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
    const antes = await fichaParaAuditar(this.dependencias, pago);
    const anulacion = await this.anularEnBancos(operador, { pago, motivo, fecha });
    // Sin inverso el pago «nunca existió»: su partida se cancela en su mes, y así queda guardado (PL-CHQ-b).
    const guardada = anulacion.anulacionEnBancos === 'sin_inverso' ? pago.fecha : anulacion.fechaDeAnulacion;
    await this.dependencias.pagos.anular(pago.id, { fecha: guardada, motivo });
    await this.registrador.actualizarPlanillas(await this.planillasDe(pago), false);
    if (retiro) await this.desglose.fijar(operador, retiro);
    // Con las planillas ya bloqueadas y antes de publicar, como al pagar.
    if (pago.forma === 'efectivo_sin_banco') await this.dependencias.dineroGuardado.tomarTurno(operador);
    await this.dejarRastro(operador, { pago, antes, motivo, anulacion });
    const ficha = await fichaDelPagoPorId(this.dependencias, pago.id, { vista });
    await this.devolverALoGuardado(operador, { pago, motivo, fecha });
    return ficha;
  }

  /** Si el pago salió por Bancos, lo anula allá; la fecha contable es la del inverso si lo hubo. */
  private async anularEnBancos(
    operador: Operador,
    datos: { pago: PagoDePlanilla; motivo: string; fecha: string },
  ): Promise<AnulacionContable> {
    const { pago, motivo, fecha } = datos;
    if (pago.movimientoId === null) return { fechaDeAnulacion: fecha, anulacionEnBancos: null };
    const hecha = await this.dependencias.bancos.anularMovimiento(operador, {
      documentoId: pago.id,
      movimientoId: pago.movimientoId,
      motivo: `Anulado desde Planilla: ${motivo}`,
      fecha,
    });
    return { fechaDeAnulacion: hecha.fechaDelInverso ?? fecha, anulacionEnBancos: hecha.forma };
  }

  /** Va de último, como al pagar; el turno del dinero ya se tomó. */
  private async devolverALoGuardado(
    operador: Operador,
    { pago, motivo, fecha }: { pago: PagoDePlanilla; motivo: string; fecha: string },
  ): Promise<void> {
    if (pago.forma !== 'efectivo_sin_banco') return;
    await this.dependencias.dineroGuardado.pagoAnulado(operador, { pagoDePlanillaId: pago.id, fecha, motivo });
  }

  private planillasDe(pago: PagoDePlanilla): Promise<string[]> {
    const vigentes = pago.recibos.filter(({ vigente }) => vigente);
    return this.dependencias.consultas.planillasDe(vigentes.map(({ reciboId }) => reciboId));
  }

  private async dejarRastro(
    operador: Operador,
    datos: { pago: PagoDePlanilla; antes: PagoDto; motivo: string; anulacion: AnulacionContable },
  ): Promise<void> {
    const { pago, antes, motivo, anulacion } = datos;
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PAGOS,
      registroId: pago.id,
      accion: 'anular',
      anterior: antes,
      motivo,
    });
    await this.dependencias.eventos.publicar([await this.registrador.eventoDeAnulacion(operador, pago, anulacion)]);
  }
}
