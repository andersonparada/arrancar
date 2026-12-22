import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import type {
  CancelacionPlanificada,
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PartidaPlanificada,
  PlanDeHecho,
  ReglaDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { fechaDeOcurrencia, fechaDelPlan, planDesdeElInicio } from '../../../dominio/hechos/plan-de-hecho.js';
import type { HechoPorAnotar } from '../../puertos/puertos-de-hechos.js';
import { AltaPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import { BuscadorDeAltaPendiente } from './buscador-de-alta-pendiente.js';
import { CanceladorDePartidas } from './cancelador-de-partidas.js';
import { DefensaDelOrigen } from './defensa-del-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDePartida } from './generador-de-partida.js';
import { resolverElPendiente } from './resolutor-de-pendientes.js';
import { ReplaneadorDeAsignaciones } from './replaneador-de-asignaciones.js';
import { ResolutorDelOrigen } from './resolutor-del-origen.js';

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

/**
 * El estado de una cancelación ya aplicada. Si era anterior al inicio y no había partida que deshacer, la recogió la
 * apertura: queda `anterior_al_inicio`.
 */
function estadoDeLaCancelacion(plan: CancelacionPlanificada, deshechas: number, fechaDeInicio: string): EstadoDeHecho {
  if (deshechas > 0) return 'contabilizado';
  return plan.fechaDelHecho < fechaDeInicio ? 'anterior_al_inicio' : 'sin_partida';
}

const hechoDe = (evento: EventoParaRegla, fechaDelHecho: string, estado: EstadoDeHecho): HechoPorAnotar => ({
  eventoId: evento.id,
  nombre: evento.nombre,
  fechaDelHecho,
  estado,
});

/** Un error esperado de Contabilidad queda en el hecho; lo demás (un fallo de la base) sigue de largo y deshace todo. */
function conError(evento: EventoParaRegla, fecha: string, error: unknown): HechoPorAnotar {
  if (!(error instanceof ErrorEsperado)) throw error;
  return {
    ...hechoDe(evento, fecha, 'con_error'),
    errorCodigo: error.codigo,
    errorDetalle: error.message.slice(0, 500),
  };
}

/**
 * Procesa un evento registrado (CT-P2): lo anota en la bandeja y arma su partida en un punto de guardado (`aislar`):
 * si falla con un error esperado, se deshace solo la partida, el hecho queda `con_error` y la operación del otro módulo
 * sigue. Procesar dos veces el mismo evento no hace nada (idempotencia por la llave del hecho).
 */
export class ProcesadorDeEvento {
  private readonly generador: GeneradorDePartida;
  private readonly canceladorDePartidas: CanceladorDePartidas;
  private readonly altaPendiente: BuscadorDeAltaPendiente;
  private readonly resolutor: ResolutorDelOrigen;
  private readonly replaneador: ReplaneadorDeAsignaciones;
  private readonly defensa: DefensaDelOrigen;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.altaPendiente = new BuscadorDeAltaPendiente(dependencias);
    this.generador = new GeneradorDePartida(dependencias);
    this.canceladorDePartidas = new CanceladorDePartidas(dependencias);
    this.resolutor = new ResolutorDelOrigen(dependencias);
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
    return this.anotar(hechoDe(evento, fecha, 'sin_partida'));
  }

  private async aplicar(
    operador: Operador,
    datos: { evento: EventoParaRegla; plan: PlanDeHecho; opciones: OpcionesDeProceso },
  ): Promise<EstadoDeHecho> {
    const { evento, opciones } = datos;
    const fecha = fechaDelPlan(datos.plan);
    if (datos.plan.tipo === 'sin_partida') return this.sinPartida(evento, datos.plan);
    const plan = planDesdeElInicio(datos.plan, opciones.contexto, evento);
    if (!plan) return this.anotar(hechoDe(evento, fecha, 'anterior_al_inicio'));
    if (plan.tipo === 'cancelacion' && !opciones.reproceso)
      await this.canceladorDePartidas.exigirSinVeto(plan.cancelacion);
    await this.dependencias.hechos.anotar(hechoDe(evento, fecha, 'pendiente'));
    const origenCorregido = datos.plan.tipo === 'correccion' ? datos.plan.cancelacion.origen : null;
    return this.contabilizar(operador, { evento, plan, origenCorregido, fecha, ...opciones });
  }

  private async contabilizar(operador: Operador, datos: Contabilizacion & { fecha: string }): Promise<EstadoDeHecho> {
    const { evento, fecha } = datos;
    try {
      const estado = await this.dependencias.unidadDeTrabajo.aislar(() => this.hacer(operador, datos));
      await this.dependencias.hechos.resolver(hechoDe(evento, fecha, estado));
      return estado;
    } catch (error) {
      const hecho = conError(evento, fecha, error);
      await this.dependencias.hechos.resolver(hecho);
      return hecho.estado;
    }
  }

  private async hacer(operador: Operador, datos: Contabilizacion): Promise<EstadoDeHecho> {
    const { evento, plan, contexto } = datos;
    if (plan.tipo === 'partida') return this.generar(operador, { evento, plan: plan.partida, contexto });
    if (plan.tipo === 'sin_partida') return 'sin_partida';
    const causa = { eventoId: evento.id, nombre: evento.nombre };
    if (plan.tipo === 'cancelacion') await this.defensa.exigirSinCosto(plan.cancelacion, datos);
    const deshechas = await this.canceladorDePartidas.cancelar(operador, { plan: plan.cancelacion, causa });
    if (deshechas === 0 && (await this.altaPendiente.existe(plan.cancelacion.origen, contexto)))
      throw new AltaPorContabilizar(evento.nombre);
    if (plan.tipo === 'correccion') return this.corregir(operador, { evento, plan, contexto, causa });
    // La corrección quedó antes del inicio y sin partida nueva: el origen ya no tiene partida y sus costos cambian de Haber.
    if (datos.origenCorregido)
      await this.replaneador.replanear(operador, { origen: datos.origenCorregido, causa, contexto });
    return estadoDeLaCancelacion(plan.cancelacion, deshechas, contexto.fechaDeInicio);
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
  ): Promise<EstadoDeHecho> {
    const { evento, plan, contexto, causa } = datos;
    const estado = await this.generar(operador, { evento, plan: plan.partida, contexto });
    await this.replaneador.replanear(operador, { origen: plan.cancelacion.origen, causa, contexto });
    return estado;
  }

  private async generar(
    operador: Operador,
    datos: { evento: EventoParaRegla; plan: PartidaPlanificada; contexto: ContextoDeReglas },
  ): Promise<EstadoDeHecho> {
    const { evento, contexto } = datos;
    const plan = await this.resolutor.completar(datos.plan, { evento, contexto });
    if (await this.generador.generar(operador, { eventoId: evento.id, plan })) return 'contabilizado';
    if (plan.soloConPartidaVigente && (await this.altaPendiente.existe(plan.origen, contexto)))
      throw new AltaPorContabilizar(evento.nombre);
    return 'sin_partida';
  }
}
