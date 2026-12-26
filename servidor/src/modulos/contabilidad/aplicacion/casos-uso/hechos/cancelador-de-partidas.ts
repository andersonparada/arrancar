import { partidaParaAuditoria } from '../../dto/partida-para-auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { conElIvaDeclarado } from '../../../dominio/hechos/iva-declarado.js';
import type { CancelacionPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { partidaAutomatica } from '../../../dominio/partida-automatica.js';
import type { Partida } from '../../../dominio/partida.js';
import { periodoDeFecha } from '../../../dominio/periodo.js';
import { ContabilizadorDePartida } from '../partidas/contabilizador-de-partida.js';
import { RECURSO_DE_PARTIDAS } from '../partidas/dependencias-de-partidas.js';
import { AjustadorDeReversa } from './ajustador-de-reversa.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { vigentesDelMomento } from './partidas-del-momento.js';

/** El evento que deshace la partida. Su nombre es un código interno: no va al motivo ni a la glosa. */
export interface CausaDeLaCancelacion {
  eventoId: string;
  /** El orden de llegada del evento: lo que nació de uno posterior no se deshace con él. */
  numero?: number;
}

/**
 * Deshace lo ya contabilizado de un documento (§3.4): anula la partida si su período sigue abierto y el hecho «nunca
 * existió»; si no, la reversa con la fecha del evento (o el primer día abierto). Una cancelación en un período cerrado
 * es un veto en línea (`exigirSinVeto`); el reproceso, que ya no puede vetar, reversa.
 */
export class CanceladorDePartidas {
  private readonly contabilizador: ContabilizadorDePartida;
  private readonly ajustador: AjustadorDeReversa;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.contabilizador = new ContabilizadorDePartida(dependencias);
    this.ajustador = new AjustadorDeReversa(dependencias.enlaces, dependencias.cuentas);
  }

  /** @throws PeriodoContableCerrado o PeriodoDefinitivo si hay que anular una partida cuyo período ya no admite cambios. */
  async exigirSinVeto(plan: CancelacionPlanificada): Promise<void> {
    const { cancelacion } = plan;
    if (cancelacion.forma !== 'cancelar' || cancelacion.sinVeto) return;
    for (const partida of await this.propiasDe(plan)) (await this.periodoDe(partida)).exigirAbierto();
  }

  /**
   * @param datos.salvoLasPropias no deshace lo que el mismo evento que la causa ya asentó.
   * @returns las partidas que se anularon o se reversaron (ninguna: el hecho no tenía partida que deshacer).
   */
  async cancelar(
    operador: Operador,
    datos: { plan: CancelacionPlanificada; causa: CausaDeLaCancelacion; salvoLasPropias?: boolean },
  ): Promise<readonly Partida[]> {
    const todas = await this.propiasDe(datos.plan, datos.causa.numero);
    const vigentes = datos.salvoLasPropias
      ? todas.filter((partida) => partida.instantanea().hechoEventoId !== datos.causa.eventoId)
      : todas;
    const plan = conElIvaDeclarado(datos.plan, todas);
    for (const partida of vigentes) await this.deshacer(operador, { partida, ...datos, plan });
    return vigentes;
  }

  /** La que quitó lo que recogió la apertura se queda: solo la anula un rearme (CT-ORI-h). */
  private async propiasDe({ origen }: CancelacionPlanificada, numero?: number): Promise<Partida[]> {
    const vigentes = await vigentesDelMomento(this.dependencias, origen, numero);
    return vigentes.filter((partida) => !partida.instantanea().deLoRecogido);
  }

  /** Las de algo que recogió la apertura se reversan aunque su mes siga abierto, y quedan marcadas (CT-ORI-h). */
  async deshacerDeLoRecogido(
    operador: Operador,
    { partidas, ...datos }: { partidas: readonly Partida[]; plan: CancelacionPlanificada; causa: CausaDeLaCancelacion },
  ): Promise<void> {
    for (const partida of partidas) await this.deshacer(operador, { partida, ...datos, deLoRecogido: true });
  }

  private async deshacer(
    operador: Operador,
    datos: { partida: Partida; plan: CancelacionPlanificada; causa: CausaDeLaCancelacion; deLoRecogido?: boolean },
  ): Promise<void> {
    const { partida, plan, causa } = datos;
    const abierto = (await this.periodoDe(partida)).estaAbierto;
    const { motivo } = plan;
    const anterior = partidaParaAuditoria(await this.dependencias.consultas.obtener(partida.id.valor));
    if (abierto && plan.cancelacion.forma === 'cancelar') await this.anular(operador, { partida, motivo });
    else await this.reversar(operador, { partida, plan, causa, deLoRecogido: datos.deLoRecogido });
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PARTIDAS,
      registroId: partida.id.valor,
      accion: 'anular',
      anterior,
      motivo,
    });
  }

  private async anular(operador: Operador, datos: { partida: Partida; motivo: string }): Promise<void> {
    datos.partida.anular({ usuarioId: operador.usuarioId, motivo: datos.motivo, ahora: new Date() });
    await this.dependencias.partidas.guardar(datos.partida);
  }

  private async reversar(
    operador: Operador,
    datos: { partida: Partida; plan: CancelacionPlanificada; causa: CausaDeLaCancelacion; deLoRecogido?: boolean },
  ): Promise<void> {
    const { partida, plan, causa, deLoRecogido } = datos;
    const original = partida.instantanea();
    const ajustes = await this.ajustesDe(partida, plan);
    const fechaDelHecho = plan.fechaDelHecho > original.fecha ? plan.fechaDelHecho : original.fecha;
    const reversa = partidaAutomatica({
      empresaId: operador.empresaId,
      hechoEventoId: causa.eventoId,
      fecha: await this.dependencias.calendario.primerDiaAbierto(fechaDelHecho),
      fechaDelHecho,
      glosa: `Reversa de la partida ${original.numero}: ${plan.motivo}`.slice(0, 500),
      origen: plan.origen,
      lineas: await this.ajustador.invertir(original.lineas, ajustes),
      reversaDeId: partida.id,
      deLoRecogido,
    });
    await this.contabilizador.revisar(reversa);
    await this.dependencias.partidas.agregar(reversa);
    await this.contabilizador.hacerEfectiva(reversa);
  }

  private async ajustesDe(partida: Partida, plan: CancelacionPlanificada) {
    const declarado = plan.cancelacion.ajustes?.periodoDeclarado ?? false;
    const { bancoALaTransitoria, transitoriaAlBanco } = plan.cancelacion.ajustes ?? {};
    const cerrados = await this.dependencias.calendario.ejerciciosCerrados();
    const ejercicioCerrado = cerrados.has(partida.ejercicio);
    return { ivaDeUnaDeclaracion: declarado, ejercicioCerrado, bancoALaTransitoria, transitoriaAlBanco };
  }

  private periodoDe(partida: Partida) {
    return this.dependencias.periodos.bloquearParaEscribir(periodoDeFecha(partida.fecha, partida.mes === 13));
  }
}
