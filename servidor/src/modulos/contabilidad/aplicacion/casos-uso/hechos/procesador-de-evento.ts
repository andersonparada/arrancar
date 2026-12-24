import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PlanDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { fechaDelPlan, partidasDelPlan, planDesdeElInicio } from '../../../dominio/hechos/plan-de-hecho.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from '../../../dominio/hechos/reglas/libro-de-compras-registrado.js';
import type { HechoGuardado, HechoPorAnotar } from '../../puertos/puertos-de-hechos.js';
import type { HallazgoDeSalida } from '../../../dominio/hechos/salidas-de-la-puente.js';
import { AltaPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import { conError, enEspera, estadoDeLaCancelacion, hechoDe } from './anotaciones-de-hecho.js';
import { BuscadorDeAltaPendiente } from './buscador-de-alta-pendiente.js';
import { BuscadorDeAnulacion } from './buscador-de-anulacion.js';
import { CanceladorDePartidas } from './cancelador-de-partidas.js';
import { DefensaDelOrigen } from './defensa-del-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDeHecho, type Generado } from './generador-de-hecho.js';
import { planearConRegla } from './planear-con-regla.js';
import { ReplaneadorDeAsignaciones } from './replaneador-de-asignaciones.js';
import { RequisitosDeCancelacion } from './requisitos-de-cancelacion.js';
import { resolverElPendiente } from './resolutor-de-pendientes.js';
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

/** En línea ve la apertura armada de ahora; al reprocesar conserva la que vio entonces. */
const conLaAperturaVista = (
  evento: EventoParaRegla,
  { previo, opciones }: { previo: HechoGuardado | null; opciones: OpcionesDeProceso },
): EventoParaRegla => ({
  ...evento,
  aperturaVista: (opciones.reproceso ? previo?.aperturaVista : opciones.contexto.aperturaArmadaEn) ?? null,
});

const soloEstado = (estado: EstadoDeHecho): Generado => ({ estado, reprocesar: [] });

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
  private readonly generadorDeHecho: GeneradorDeHecho;
  private readonly canceladorDePartidas: CanceladorDePartidas;
  private readonly altaPendiente: BuscadorDeAltaPendiente;
  private readonly anulaciones: BuscadorDeAnulacion;
  private readonly replaneador: ReplaneadorDeAsignaciones;
  private readonly defensa: DefensaDelOrigen;
  private readonly requisitos: RequisitosDeCancelacion;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.altaPendiente = new BuscadorDeAltaPendiente(dependencias);
    this.anulaciones = new BuscadorDeAnulacion(dependencias);
    this.generadorDeHecho = new GeneradorDeHecho(dependencias);
    this.canceladorDePartidas = new CanceladorDePartidas(dependencias);
    this.replaneador = new ReplaneadorDeAsignaciones(dependencias);
    this.defensa = new DefensaDelOrigen(dependencias.pendientes);
    this.requisitos = new RequisitosDeCancelacion(dependencias);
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
    const visto = conLaAperturaVista(evento, { previo, opciones });
    const plan = planearConRegla(regla, visto, opciones.contexto);
    if ('estado' in plan) return this.anotar(plan);
    return this.aplicar(operador, { evento: visto, plan, opciones });
  }

  private async anotar(hecho: HechoPorAnotar): Promise<EstadoDeHecho> {
    await this.dependencias.hechos.anotar(hecho);
    return hecho.estado;
  }

  private async aplicar(
    operador: Operador,
    datos: { evento: EventoParaRegla; plan: PlanDeHecho; opciones: OpcionesDeProceso },
  ): Promise<EstadoDeHecho> {
    const { evento, opciones } = datos;
    const fecha = fechaDelPlan(datos.plan);
    if (datos.plan.tipo === 'sin_partida') return this.anotarSinPartida(operador, { ...datos, plan: datos.plan });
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

  private async anotarSinPartida(
    operador: Operador,
    datos: {
      evento: EventoParaRegla;
      plan: Extract<PlanDeHecho, { tipo: 'sin_partida' }>;
      opciones: OpcionesDeProceso;
    },
  ): Promise<EstadoDeHecho> {
    const { evento, plan, opciones } = datos;
    const { fechaDelHecho: fecha, resuelve: pendiente } = plan;
    try {
      if (pendiente) await resolverElPendiente(this.dependencias, { pendiente, nombre: evento.nombre, fecha });
    } catch (error) {
      return this.anotar(conError(evento, fecha, error));
    }
    const estado = await this.anotar({ ...hechoDe(evento, fecha, 'sin_partida'), avisoCodigo: plan.aviso });
    if (plan.reprocesar) await this.reprocesarSalidas(operador, [plan.reprocesar], opciones.contexto);
    return estado;
  }

  private async contabilizar(operador: Operador, datos: Contabilizacion & { fecha: string }): Promise<EstadoDeHecho> {
    const { evento, fecha } = datos;
    try {
      const generado = await this.dependencias.unidadDeTrabajo.aislar(() => this.hacer(operador, datos));
      const { estado, motivo, reprocesar } = generado;
      const errorDetalle = estado === 'sin_partida' ? motivo : undefined;
      await this.dependencias.hechos.resolver({ ...hechoDe(evento, fecha, estado), errorDetalle });
      await this.reprocesarSalidas(operador, reprocesar, datos.contexto);
      return estado;
    } catch (error) {
      const hecho = conError(evento, fecha, error);
      await this.dependencias.hechos.resolver(hecho);
      return hecho.estado;
    }
  }

  private async hacer(operador: Operador, datos: Contabilizacion): Promise<Generado> {
    const { plan } = datos;
    if (plan.tipo === 'partida') return this.generadorDeHecho.generar(operador, { ...datos, partidas: [plan.partida] });
    if (plan.tipo === 'partidas') return this.generadorDeHecho.generar(operador, { ...datos, partidas: plan.partidas });
    return deshaceAlgo(plan) ? this.deshacer(operador, { ...datos, plan }) : soloEstado('sin_partida');
  }

  private async deshacer(
    operador: Operador,
    datos: Contabilizacion & { plan: Extract<PlanDeHecho, { tipo: 'cancelacion' | 'correccion' }> },
  ): Promise<Generado> {
    const { evento, plan, contexto } = datos;
    const causa = { eventoId: evento.id, nombre: evento.nombre };
    if (plan.tipo === 'cancelacion') await this.requisitos.exigir(plan.cancelacion, datos);
    if (plan.tipo === 'cancelacion') await this.defensa.exigirSinCosto(plan.cancelacion, datos);
    const deshechas = await this.canceladorDePartidas.cancelar(operador, { plan: plan.cancelacion, causa });
    if (deshechas === 0 && (await this.altaPendiente.existe(plan.cancelacion.origen, contexto)))
      throw new AltaPorContabilizar(evento.nombre);
    if (plan.tipo === 'correccion') return this.corregir(operador, { ...datos, plan, causa });
    return this.terminarLaCancelacion(operador, { ...datos, plan, causa, deshechas });
  }

  private async terminarLaCancelacion(
    operador: Operador,
    datos: Contabilizacion & {
      plan: Extract<PlanDeHecho, { tipo: 'cancelacion' }>;
      causa: { eventoId: string; nombre: string };
      deshechas: number;
    },
  ): Promise<Generado> {
    const { evento, plan, contexto, causa, deshechas } = datos;
    const cancelado = { plan: plan.cancelacion, contexto, deshechas, nombre: evento.nombre };
    const partida = await partidaPorLaApertura(this.dependencias, cancelado);
    if (partida) return this.generadorDeHecho.generar(operador, { ...datos, partidas: [partida] });
    // La corrección quedó antes del inicio y sin partida nueva: el origen ya no tiene partida y sus costos cambian de Haber.
    if (datos.origenCorregido)
      await this.replaneador.replanear(operador, { origen: datos.origenCorregido, causa, contexto });
    return soloEstado(estadoDeLaCancelacion(plan.cancelacion, deshechas, contexto.fechaDeInicio));
  }

  /** Contabiliza la partida nueva y vuelve a planear los costos que Cultivos ya había asignado desde ese origen. */
  private async corregir(
    operador: Operador,
    datos: Contabilizacion & {
      plan: Extract<PlanDeHecho, { tipo: 'correccion' }>;
      causa: { eventoId: string; nombre: string };
    },
  ): Promise<Generado> {
    const { plan, contexto, causa } = datos;
    const generado = await this.generadorDeHecho.generar(operador, { ...datos, partidas: [plan.partida] });
    await this.replaneador.replanear(operador, { origen: plan.cancelacion.origen, causa, contexto });
    return generado;
  }

  /** La salida que esperaba un dato de este hecho se vuelve a contabilizar. */
  private async reprocesarSalidas(
    operador: Operador,
    salidas: readonly HallazgoDeSalida[],
    contexto: ContextoDeReglas,
  ): Promise<void> {
    for (const salida of salidas) {
      const eventos = await this.dependencias.pendientes.conDato([salida.evento], salida);
      for (const { evento, estado } of eventos) {
        if (estado === 'con_error') await this.procesar(operador, evento, { reproceso: true, contexto });
      }
    }
  }
}
