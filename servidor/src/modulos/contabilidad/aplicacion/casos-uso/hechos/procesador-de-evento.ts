import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import type {
  CancelacionPlanificada,
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PlanDeHecho,
  ReglaDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import {
  fechaDeOcurrencia,
  fechaDelPlan,
  partidasDelPlan,
  planDesdeElInicio,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from '../../../dominio/hechos/reglas/libro-de-compras-registrado.js';
import type { HechoPorAnotar } from '../../puertos/puertos-de-hechos.js';
import { AltaPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import { conError, enEspera, estadoDeLaCancelacion, hechoDe } from './anotaciones-de-hecho.js';
import { BuscadorDeAltaPendiente } from './buscador-de-alta-pendiente.js';
import { BuscadorDeAnulacion } from './buscador-de-anulacion.js';
import { CanceladorDePartidas } from './cancelador-de-partidas.js';
import { DefensaDelOrigen } from './defensa-del-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { resolverElPendiente } from './resolutor-de-pendientes.js';
import { PartidasDelHecho, type ResultadoDelHecho } from './partidas-del-hecho.js';
import { ReplaneadorDeAsignaciones } from './replaneador-de-asignaciones.js';
import { partidaPorLaApertura } from './salida-de-la-apertura.js';

export interface OpcionesDeProceso {
  /** Un reproceso no veta: una cancelación en un período cerrado se convierte en reversa. */
  reproceso: boolean;
  contexto: ContextoDeReglas;
}

/** Lo que se contabiliza de un evento: su plan ya ajustado al inicio. */
interface Contabilizacion {
  evento: EventoParaRegla;
  plan: PlanDeHecho;
  contexto: ContextoDeReglas;
  reproceso: boolean;
  /** El origen que este evento corrige, aunque el ajuste al inicio haya dejado el plan en cancelación. */
  origenCorregido: OrigenDePartida | null;
}

/** Por qué no queda nada que asentar: la compra conserva su texto. */
const anulado = (plan: PlanDeHecho): string =>
  partidasDelPlan(plan).some(({ origen }) => origen.modulo === RECURSO_DE_DOCUMENTOS_DE_COMPRA)
    ? 'La compra ya está anulada.'
    : 'El documento ya está anulado.';

/** Las cancelaciones y las correcciones (los planes en espera ya se anotaron antes de llegar aquí). */
const deshaceAlgo = (plan: PlanDeHecho): plan is Extract<PlanDeHecho, { tipo: 'cancelacion' | 'correccion' }> =>
  plan.tipo === 'cancelacion' || plan.tipo === 'correccion';

/**
 * Procesa un evento registrado (CT-P2): lo anota en la bandeja y arma su partida en un punto de guardado (`aislar`):
 * si falla con un error esperado, se deshace solo la partida, el hecho queda `con_error` y la operación del otro módulo
 * sigue. Procesar dos veces el mismo evento no hace nada (idempotencia por la llave del hecho).
 */
export class ProcesadorDeEvento {
  private readonly canceladorDePartidas: CanceladorDePartidas;
  private readonly altaPendiente: BuscadorDeAltaPendiente;
  private readonly anulaciones: BuscadorDeAnulacion;
  private readonly replaneador: ReplaneadorDeAsignaciones;
  private readonly defensa: DefensaDelOrigen;
  private readonly partidas: PartidasDelHecho;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.altaPendiente = new BuscadorDeAltaPendiente(dependencias);
    this.anulaciones = new BuscadorDeAnulacion(dependencias);
    this.canceladorDePartidas = new CanceladorDePartidas(dependencias);
    this.partidas = new PartidasDelHecho(dependencias, this.altaPendiente);
    this.replaneador = new ReplaneadorDeAsignaciones(dependencias);
    this.defensa = new DefensaDelOrigen(dependencias.pendientes);
  }

  /** @returns el estado en que quedó el hecho, o `null` si Contabilidad no sabe contabilizar ese evento. */
  async procesar(
    operador: Operador,
    evento: EventoParaRegla,
    opciones: OpcionesDeProceso,
  ): Promise<EstadoDeHecho | null> {
    const regla = this.dependencias.catalogo.de(evento.nombre);
    if (!regla) return null;
    const previo = await this.dependencias.hechos.buscarBloqueando(evento.id);
    if (previo && !(opciones.reproceso && ['pendiente', 'con_error'].includes(previo.estado))) return previo.estado;
    const plan = this.planear(regla, evento, opciones.contexto);
    if ('estado' in plan) return this.anotar(plan);
    return this.aplicar(operador, { evento, plan, opciones });
  }

  private planear(
    regla: ReglaDeHecho,
    evento: EventoParaRegla,
    contexto: ContextoDeReglas,
  ): PlanDeHecho | HechoPorAnotar {
    try {
      return regla.planear(evento, contexto);
    } catch (error) {
      return conError(evento, fechaDeOcurrencia(evento), error);
    }
  }

  private async anotar(hecho: HechoPorAnotar): Promise<EstadoDeHecho> {
    await this.dependencias.hechos.anotar(hecho);
    return hecho.estado;
  }

  private async sinPartida(evento: EventoParaRegla, plan: Extract<PlanDeHecho, { tipo: 'sin_partida' }>) {
    const { fechaDelHecho: fecha, resuelve: pendiente } = plan;
    try {
      if (pendiente) await resolverElPendiente(this.dependencias, { pendiente, nombre: evento.nombre, fecha });
    } catch (error) {
      return this.anotar(conError(evento, fecha, error));
    }
    return this.anotar({ ...hechoDe(evento, fecha, 'sin_partida'), avisoCodigo: plan.aviso });
  }

  private async aplicar(
    operador: Operador,
    datos: { evento: EventoParaRegla; plan: PlanDeHecho; opciones: OpcionesDeProceso },
  ): Promise<EstadoDeHecho> {
    const { evento, opciones } = datos;
    const fecha = fechaDelPlan(datos.plan);
    if (datos.plan.tipo === 'sin_partida') return this.sinPartida(evento, datos.plan);
    const desdeElInicio = planDesdeElInicio(datos.plan, opciones.contexto, evento);
    if (!desdeElInicio) return this.anotar(hechoDe(evento, fecha, 'anterior_al_inicio'));
    const plan = await this.anulaciones.sinAnulados(desdeElInicio, opciones.contexto);
    if (!plan) return this.anotar({ ...hechoDe(evento, fecha, 'sin_partida'), errorDetalle: anulado(desdeElInicio) });
    if (plan.tipo === 'en_espera') return this.anotar(enEspera(evento, fecha, plan));
    if (plan.tipo === 'cancelacion' && !opciones.reproceso)
      await this.canceladorDePartidas.exigirSinVeto(plan.cancelacion);
    await this.dependencias.hechos.anotar(hechoDe(evento, fecha, 'pendiente'));
    const origenCorregido = datos.plan.tipo === 'correccion' ? datos.plan.cancelacion.origen : null;
    return this.contabilizar(operador, { evento, plan, origenCorregido, fecha, ...opciones });
  }

  private async contabilizar(operador: Operador, datos: Contabilizacion & { fecha: string }): Promise<EstadoDeHecho> {
    const { evento, fecha } = datos;
    try {
      const { estado, motivo } = await this.dependencias.unidadDeTrabajo.aislar(() => this.hacer(operador, datos));
      const errorDetalle = estado === 'sin_partida' ? motivo : undefined;
      await this.dependencias.hechos.resolver({ ...hechoDe(evento, fecha, estado), errorDetalle });
      return estado;
    } catch (error) {
      const hecho = conError(evento, fecha, error);
      await this.dependencias.hechos.resolver(hecho);
      return hecho.estado;
    }
  }

  private async hacer(operador: Operador, datos: Contabilizacion): Promise<ResultadoDelHecho> {
    const { evento, plan, contexto } = datos;
    if (plan.tipo === 'partida')
      return this.partidas.generarTodas(operador, { evento, partidas: [plan.partida], contexto });
    if (plan.tipo === 'partidas')
      return this.partidas.generarTodas(operador, { evento, partidas: plan.partidas, contexto });
    return deshaceAlgo(plan) ? this.deshacer(operador, { ...datos, plan }) : { estado: 'sin_partida' };
  }

  private async deshacer(
    operador: Operador,
    datos: Contabilizacion & { plan: Extract<PlanDeHecho, { tipo: 'cancelacion' | 'correccion' }> },
  ): Promise<ResultadoDelHecho> {
    const { evento, plan, contexto } = datos;
    if (plan.tipo === 'cancelacion' && !datos.origenCorregido) await this.exigirAltasContabilizadas(plan, datos);
    const causa = { eventoId: evento.id, nombre: evento.nombre };
    if (plan.tipo === 'cancelacion') await this.exigirResueltoLoQueRequiere(plan.cancelacion, evento.nombre);
    if (plan.tipo === 'cancelacion') await this.defensa.exigirSinCosto(plan.cancelacion, datos);
    const deshechas = await this.canceladorDePartidas.cancelar(operador, { plan: plan.cancelacion, causa });
    if (deshechas === 0 && (await this.altaPendiente.existe(plan.cancelacion.origen, contexto)))
      throw new AltaPorContabilizar(evento.nombre);
    if (plan.tipo === 'correccion') return this.corregir(operador, { evento, plan, contexto, causa });
    return this.terminarLaCancelacion(operador, { ...datos, plan, causa, deshechas });
  }

  private async exigirResueltoLoQueRequiere({ requiereAntes }: CancelacionPlanificada, nombre: string): Promise<void> {
    if (!requiereAntes) return;
    const eventos = await this.dependencias.pendientes.conDato([requiereAntes.evento], requiereAntes);
    const resueltos = ['contabilizado', 'sin_partida', 'anterior_al_inicio'];
    if (!eventos.some(({ estado }) => estado !== null && resueltos.includes(estado)))
      throw new AltaPorContabilizar(nombre);
  }

  private async terminarLaCancelacion(
    operador: Operador,
    datos: Contabilizacion & {
      plan: Extract<PlanDeHecho, { tipo: 'cancelacion' }>;
      causa: { eventoId: string; nombre: string };
      deshechas: number;
    },
  ): Promise<ResultadoDelHecho> {
    const { evento, plan, contexto, causa, deshechas } = datos;
    const cancelado = { plan: plan.cancelacion, contexto, deshechas, nombre: evento.nombre };
    const partida = await partidaPorLaApertura(this.dependencias, cancelado);
    if (partida) return this.partidas.generar(operador, { evento, plan: partida, contexto });
    // La corrección quedó antes del inicio y sin partida nueva: el origen ya no tiene partida y sus costos cambian de Haber.
    if (datos.origenCorregido)
      await this.replaneador.replanear(operador, { origen: datos.origenCorregido, causa, contexto });
    return { estado: estadoDeLaCancelacion(plan.cancelacion, deshechas, contexto.fechaDeInicio) };
  }

  /**
   * Una anulación no deshace a medias: si el alta de su origen aún no se contabiliza, espera aunque ya haya otras
   * partidas de ese documento (un cambio de marca).
   */
  private async exigirAltasContabilizadas(
    { cancelacion }: Extract<PlanDeHecho, { tipo: 'cancelacion' }>,
    { evento, contexto }: Contabilizacion,
  ): Promise<void> {
    if (await this.altaPendiente.existeAntesDe(cancelacion.origen, contexto, evento.id))
      throw new AltaPorContabilizar(evento.nombre);
  }

  /** Contabiliza la partida nueva y vuelve a planear los costos que Cultivos ya había asignado desde ese origen. */
  private async corregir(
    operador: Operador,
    datos: {
      evento: EventoParaRegla;
      plan: Extract<PlanDeHecho, { tipo: 'correccion' }>;
      contexto: ContextoDeReglas;
      causa: { eventoId: string; nombre: string };
    },
  ): Promise<ResultadoDelHecho> {
    const { evento, plan, contexto, causa } = datos;
    const resultado = await this.partidas.generar(operador, { evento, plan: plan.partida, contexto });
    await this.replaneador.replanear(operador, { origen: plan.cancelacion.origen, causa, contexto });
    return resultado;
  }
}
