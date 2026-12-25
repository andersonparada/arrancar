import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PlanDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { AltaPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import { estadoDeLaCancelacion } from './anotaciones-de-hecho.js';
import { AnulacionDeLoRecogido } from './anulacion-de-lo-recogido.js';
import { AnulacionDelChequeLigado } from './anulacion-del-cheque-ligado.js';
import { AnulacionDelPosfechado } from './anulacion-del-posfechado.js';
import { CORRECCION } from './asentador-de-contraria.js';
import { BuscadorDeAltaPendiente } from './buscador-de-alta-pendiente.js';
import { CanceladorDePartidas } from './cancelador-de-partidas.js';
import { DefensaDelOrigen } from './defensa-del-origen.js';
import { devolverLoPosterior } from './devolver-lo-posterior.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import type { GeneradorDeHecho, Generado } from './generador-de-hecho.js';
import { esLaNotaNuevaDe, reemplazadaDespues } from './lo-posterior-de-la-nota.js';
import { ReplaneadorDeAsignaciones } from './replaneador-de-asignaciones.js';
import { RequisitosDeCancelacion } from './requisitos-de-cancelacion.js';
import { porRevertirAMano } from './por-revertir-a-mano.js';
import { partidaPorLaApertura } from './salida-de-la-apertura.js';

/** Una cancelación o una corrección por aplicar. */
export interface Deshaciendo {
  evento: EventoParaRegla;
  plan: Extract<PlanDeHecho, { tipo: 'cancelacion' | 'correccion' }>;
  contexto: ContextoDeReglas;
  reproceso: boolean;
  /** El origen que este evento corrige, aunque el ajuste al inicio haya dejado el plan en cancelación. */
  origenCorregido: OrigenDePartida | null;
  /** Avisa que devolvió a pendientes hechos posteriores: quien reprocesa los toma en la misma corrida. */
  alDevolverPendientes?: () => void;
}

type Causa = { eventoId: string };

/** Aplica las cancelaciones y las correcciones: deshace lo contabilizado y asienta lo que haga falta. */
export class DeshacedorDeHecho {
  private readonly canceladorDePartidas: CanceladorDePartidas;
  private readonly altaPendiente: BuscadorDeAltaPendiente;
  private readonly replaneador: ReplaneadorDeAsignaciones;
  private readonly defensa: DefensaDelOrigen;
  private readonly requisitos: RequisitosDeCancelacion;
  private readonly loRecogido: AnulacionDeLoRecogido;
  private readonly chequeLigado: AnulacionDelChequeLigado;
  private readonly posfechado: AnulacionDelPosfechado;

  constructor(
    private readonly dependencias: DependenciasDeHechos,
    private readonly generadorDeHecho: GeneradorDeHecho,
  ) {
    this.altaPendiente = new BuscadorDeAltaPendiente(dependencias);
    this.canceladorDePartidas = new CanceladorDePartidas(dependencias);
    this.replaneador = new ReplaneadorDeAsignaciones(dependencias);
    this.defensa = new DefensaDelOrigen(dependencias.pendientes);
    this.requisitos = new RequisitosDeCancelacion(dependencias);
    this.loRecogido = new AnulacionDeLoRecogido(dependencias);
    this.chequeLigado = new AnulacionDelChequeLigado(dependencias);
    this.posfechado = new AnulacionDelPosfechado(dependencias);
  }

  /** En línea, un período cerrado veta la cancelación antes de anotar nada. */
  exigirSinVeto({ plan, reproceso }: Pick<Deshaciendo, 'plan' | 'reproceso'>): Promise<void> {
    if (plan.tipo !== 'cancelacion' || reproceso) return Promise.resolve();
    return this.canceladorDePartidas.exigirSinVeto(plan.cancelacion);
  }

  async deshacer(operador: Operador, datos: Deshaciendo): Promise<Generado> {
    const { evento, plan } = datos;
    // Una corrección deshace lo último que haya; una anulación, solo lo que había cuando llegó.
    const numero = plan.tipo === 'cancelacion' ? evento.numero : undefined;
    const causa = { eventoId: evento.id, numero };
    if (plan.tipo === 'cancelacion') await this.requisitos.exigir(plan.cancelacion, datos);
    if (plan.tipo === 'cancelacion') await this.defensa.exigirSinCosto(plan.cancelacion, datos);
    const aparte = await this.porOtroCamino(operador, datos);
    if (aparte) return aparte;
    const deshechas = await this.deshacerPartidas(operador, datos, causa);
    if (await this.faltaElAlta(datos, deshechas)) throw new AltaPorContabilizar(evento.nombre);
    if (plan.tipo === 'correccion') return this.corregir(operador, { ...datos, plan, causa });
    return this.terminarLaCancelacion(operador, { ...datos, plan, causa, deshechas });
  }

  /**
   * Sin nada que deshacer, el alta que falta puede ser cualquiera. Con algo deshecho, una anulación también espera a la
   * anterior a ella: lo deshecho pudo ser solo accesorio, y el alta se asentaría después sin que nada la reverse.
   */
  private async faltaElAlta({ evento, plan, contexto }: Deshaciendo, deshechas: number): Promise<boolean> {
    const { origen } = plan.cancelacion;
    if (deshechas === 0) return this.altaPendiente.existe(origen, contexto);
    return plan.tipo === 'cancelacion' && this.altaPendiente.existeAntesDe(origen, contexto, evento.id);
  }

  /** Al regenerar otro mes, la partida que esta misma corrección asentó puede seguir: no se deshace ni se repite. */
  private async notaYaAsentada({ evento, origenCorregido, reproceso }: Deshaciendo): Promise<boolean> {
    if (!reproceso || !origenCorregido) return false;
    const vigentes = await this.dependencias.origenes.vigentesDe(origenCorregido);
    return vigentes.some((partida) => esLaNotaNuevaDe(partida, evento.id));
  }

  /** Solo vuelve a deshacer lo anterior que la regeneración dejó vigente; lo posterior y los costos no se tocan. */
  private async deshacerSoloLoViejo(operador: Operador, { evento, plan }: Deshaciendo): Promise<Generado> {
    const causa = { eventoId: evento.id, numero: evento.numero };
    const datos = { plan: plan.cancelacion, causa, salvoLasPropias: true };
    await this.canceladorDePartidas.cancelar(operador, datos);
    return { estado: 'contabilizado', reprocesar: [] };
  }

  /** @returns cuántas partidas deshizo; los hechos posteriores que las perdieron quedan pendientes. */
  private async deshacerPartidas(operador: Operador, datos: Deshaciendo, causa: Causa): Promise<number> {
    const plan = datos.plan.cancelacion;
    const deshechas = await this.canceladorDePartidas.cancelar(operador, { plan, causa });
    if (await devolverLoPosterior(this.dependencias, datos.evento, deshechas)) datos.alDevolverPendientes?.();
    return deshechas.length;
  }

  /** Lo que no deshace como siempre; `null` si nada de eso aplica. */
  private async porOtroCamino(operador: Operador, datos: Deshaciendo): Promise<Generado | null> {
    const aparte = await this.fueraDelCaminoDeSiempre(operador, datos);
    if (aparte) return aparte;
    return (await this.notaYaAsentada(datos)) ? this.deshacerSoloLoViejo(operador, datos) : null;
  }

  /** Lo que la apertura trajo y la corrección vieja ya reemplazada; `null` si sigue el camino de siempre. */
  private async fueraDelCaminoDeSiempre(operador: Operador, datos: Deshaciendo): Promise<Generado | null> {
    const { plan, evento } = datos;
    const { cancelacion } = plan;
    if (cancelacion.siLoRecogioLaApertura) return null;
    const anulando = { ...datos, cancelacion };
    const recogida =
      (await this.loRecogido.procesar(operador, anulando)) ??
      (await this.chequeLigado.procesar(operador, anulando)) ??
      (await this.posfechado.procesar(operador, anulando));
    // Lo que Cultivos asignó desde este origen se vuelve a planear solo si aquí se asentó la nota como quedó: rehacer la
    // contraria no cambia lo que dice el origen, y replanear movería el costo (quizá de un ejercicio ya cerrado).
    if (recogida?.asentoLaNotaNueva) {
      await this.replanear(operador, datos, { origen: cancelacion.origen, causa: { eventoId: evento.id } });
    }
    return recogida ?? this.correccionReemplazada(datos);
  }

  /** Una corrección que algo posterior ya reemplazó no deshace ni asienta nada (al rearmar o regenerar). */
  private async correccionReemplazada({ evento, plan }: Deshaciendo): Promise<Generado | null> {
    if (evento.nombre !== CORRECCION) return null;
    const reemplazada = await reemplazadaDespues(this.dependencias, evento, plan.cancelacion.origen);
    return reemplazada ? { estado: 'sin_partida', reprocesar: [] } : null;
  }

  private async terminarLaCancelacion(
    operador: Operador,
    datos: Deshaciendo & {
      plan: Extract<PlanDeHecho, { tipo: 'cancelacion' }>;
      causa: Causa;
      deshechas: number;
    },
  ): Promise<Generado> {
    const { evento, plan, contexto, causa, deshechas } = datos;
    const cancelado = { plan: plan.cancelacion, contexto, deshechas, nombre: evento.nombre };
    const partida = await partidaPorLaApertura(this.dependencias, cancelado);
    if (partida) return this.generadorDeHecho.generar(operador, { ...datos, partidas: [partida] });
    // La corrección quedó antes del inicio y sin partida nueva: el origen ya no tiene partida y sus costos cambian de Haber.
    if (datos.origenCorregido) await this.replanear(operador, datos, { origen: datos.origenCorregido, causa });
    const aMano = await porRevertirAMano(this.dependencias, plan.cancelacion.origen, contexto);
    if (aMano) return aMano;
    return { estado: estadoDeLaCancelacion(plan.cancelacion, deshechas, contexto.fechaDeInicio), reprocesar: [] };
  }

  /** Contabiliza la partida nueva y vuelve a planear los costos que Cultivos ya había asignado desde ese origen. */
  private async corregir(
    operador: Operador,
    datos: Deshaciendo & { plan: Extract<PlanDeHecho, { tipo: 'correccion' }>; causa: Causa },
  ): Promise<Generado> {
    const { plan, causa } = datos;
    const generado = await this.generadorDeHecho.generar(operador, { ...datos, partidas: [plan.partida] });
    await this.replanear(operador, datos, { origen: plan.cancelacion.origen, causa });
    return generado;
  }

  private async replanear(
    operador: Operador,
    { evento, contexto, alDevolverPendientes }: Deshaciendo,
    pedido: { origen: OrigenDePartida; causa: Causa },
  ): Promise<void> {
    const datos = { ...pedido, contexto, desde: evento.numero };
    if (await this.replaneador.replanear(operador, datos)) alDevolverPendientes?.();
  }
}
