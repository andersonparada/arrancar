import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { REAPERTURA_DE_ANTICIPO } from '../../../dominio/hechos/anulaciones-de-lo-recogido.js';
import { despuesDeArmar, registradoTarde } from '../../../dominio/hechos/momento-de-la-apertura.js';
import {
  mismoOrigen,
  partidasDeAlta,
  partidasDelPlan,
  type ContextoDeReglas,
  type EventoParaRegla,
  type OrigenDePartida,
  type PartidaPlanificada,
  type PlanDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { planDesdeElInicio } from '../../../dominio/hechos/plan-desde-el-inicio.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

const RECALCULO = 'inventarios.costo_recalculado';
const LIQUIDACION = 'cuentas-por-liquidar.anticipo_liquidado';
/** No reemplazan al alta: le suman o le quitan (el costo recalculado y la entrega de un pago marcada por error). */
const AJUSTAN_EL_ALTA: readonly string[] = [RECALCULO, 'planilla.entrega_de_pago_deshecha'];
/** Una deuda por daños tiene varias altas (ella y sus aumentos) y anularla las quita todas. */
const ANULACION_DE_DEUDA = 'planilla.deuda_anulada';

/** El último estado de un documento que la apertura trajo: el evento que lo dejó así y sus partidas. */
export interface Recogido {
  evento: EventoParaRegla;
  partidas: PartidaPlanificada[];
  /** De Planilla: todo se registró con la apertura ya armada y el contador no llegó a ponerlo en la suya (CT-ORI-p). */
  registradoTarde?: boolean;
}

interface Pedido {
  /** El evento que anula o corrige. */
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
}

interface EstadoDelDocumento {
  registrado: EventoConEstado;
  plan: PlanDeHecho;
  partidas: PartidaPlanificada[];
  esCorreccion: boolean;
}

/**
 * Lo que la apertura trajo de un documento (CT-ORI-h): se toma su alta por el origen y las correcciones hechas antes de
 * armar, y manda el último estado. Es recogido si quedó antes del inicio y sin partida.
 */
export class LoRecogidoPorLaApertura {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'pendientes' | 'catalogo' | 'origenes'>) {}

  async de(origen: OrigenDePartida, pedido: Pedido): Promise<Recogido | null> {
    const previos = await this.previos(origen, pedido);
    const { contexto } = pedido;
    if (previos.some((previo) => this.yaSalio(previo, { origen, contexto }))) return null;
    const estados = loQueDeshace(pedido.evento, previos).flatMap(
      (registrado) => this.estadoQueDeja(registrado, { origen, contexto }) ?? [],
    );
    const ultimos = pedido.evento.nombre === ANULACION_DE_DEUDA ? estados : estados.slice(-1);
    const recogidos = ultimos.filter((estado) => quedoEnLaApertura(estado, contexto));
    if (recogidos.length === 0) return null;
    const ajustes = previos.flatMap(({ evento }) => this.ajusteRecogido(evento, { origen, contexto }));
    return this.recogido(pedido, { recogidos, ajustes });
  }

  /** Lo de Planilla que se registró tarde no se quita: el contador nunca lo puso en su partida. */
  private async recogido(
    pedido: Pedido,
    { recogidos, ajustes }: { recogidos: EstadoDelDocumento[]; ajustes: PartidaPlanificada[] },
  ): Promise<Recogido> {
    const dePlanilla = pedido.evento.nombre.startsWith('planilla.');
    const aTiempo = dePlanilla ? await this.sinLasTardias(recogidos, pedido) : recogidos;
    const quedan = aTiempo.length > 0 ? aTiempo : recogidos;
    return {
      evento: quedan.at(-1)!.registrado.evento,
      partidas: [...quedan.flatMap(({ partidas }) => partidas), ...ajustes],
      registradoTarde: aTiempo.length === 0,
    };
  }

  private async sinLasTardias(
    estados: EstadoDelDocumento[],
    { evento, contexto }: Pedido,
  ): Promise<EstadoDelDocumento[]> {
    const aTiempo: EstadoDelDocumento[] = [];
    for (const estado of estados) {
      const { id, ocurridoEn } = estado.registrado.evento;
      const alta = { ocurridoEn, partidaAnuladaEn: await this.dependencias.origenes.partidaAnuladaEn(id) };
      if (!registradoTarde(alta, evento, contexto)) aTiempo.push(estado);
    }
    return aTiempo;
  }

  private async previos(origen: OrigenDePartida, { evento: actual }: Pedido): Promise<EventoConEstado[]> {
    const { pendientes, catalogo } = this.dependencias;
    const todos = await pendientes.queMencionan(catalogo.nombres, origen.documentoId);
    const { numero = Number.MAX_SAFE_INTEGER, id } = actual;
    return todos.filter(({ evento }) => evento.id !== id && (evento.numero ?? 0) < numero);
  }

  /**
   * Una corrección posterior al armado que lo pasó al inicio o después: desde entonces tiene su partida y lo que la
   * apertura traía ya se quitó.
   */
  private yaSalio(
    { evento, estado }: EventoConEstado,
    { origen, contexto }: { origen: OrigenDePartida; contexto: ContextoDeReglas },
  ): boolean {
    if (estado !== 'contabilizado' || !despuesDeArmar(evento, contexto)) return false;
    const plan = this.planear(evento, contexto);
    if (plan?.tipo !== 'correccion' || !mismoOrigen(plan.partida.origen, origen)) return false;
    return plan.partida.fechaDelHecho >= contexto.fechaDeInicio;
  }

  /** Lo que un recálculo o una entrega deshecha, de antes de armar y anterior al inicio, cambió del documento. */
  private ajusteRecogido(
    evento: EventoParaRegla,
    { origen, contexto }: { origen: OrigenDePartida; contexto: ContextoDeReglas },
  ): PartidaPlanificada[] {
    if (!AJUSTAN_EL_ALTA.includes(evento.nombre) || despuesDeArmar(evento, contexto)) return [];
    const plan = this.planear(evento, contexto);
    return (plan ? partidasDelPlan(plan) : []).filter(
      (partida) => mismoOrigen(partida.origen, origen) && partida.fechaDelHecho < contexto.fechaDeInicio,
    );
  }

  private estadoQueDeja(
    registrado: EventoConEstado,
    { origen, contexto }: { origen: OrigenDePartida; contexto: ContextoDeReglas },
  ): EstadoDelDocumento | null {
    const plan = this.planear(registrado.evento, contexto);
    if (!plan) return null;
    if (plan.tipo === 'correccion' && mismoOrigen(plan.cancelacion.origen, origen)) {
      if (despuesDeArmar(registrado.evento, contexto)) return null;
      return { registrado, plan, partidas: [plan.partida], esCorreccion: true };
    }
    const partidas = partidasDeAlta(plan).filter((partida) => mismoOrigen(partida.origen, origen));
    return partidas.length > 0 ? { registrado, plan, partidas, esCorreccion: false } : null;
  }

  /** Una regla que no sabe planear el evento (le falta un dato) no dice nada del documento. */
  private planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho | null {
    try {
      return this.dependencias.catalogo.de(evento.nombre)?.planear(evento, contexto) ?? null;
    } catch (error) {
      if (error instanceof ErrorEsperado) return null;
      throw error;
    }
  }
}

/**
 * Las liquidaciones de un anticipo comparten origen y reabrirlo deshace solo la última: si no dejó partida, las
 * anteriores ya estaban deshechas y no hay nada que quitar (CT-ORI-r2b).
 */
function loQueDeshace({ nombre }: EventoParaRegla, previos: EventoConEstado[]): EventoConEstado[] {
  if (nombre !== REAPERTURA_DE_ANTICIPO) return previos;
  return previos.filter(({ evento }) => evento.nombre === LIQUIDACION).slice(-1);
}

/** Con error no se sabe: quien cancela espera a que se resuelva el alta, como siempre. */
function quedoEnLaApertura(
  { registrado, plan, partidas, esCorreccion }: EstadoDelDocumento,
  contexto: ContextoDeReglas,
): boolean {
  if (esCorreccion) return partidas[0]!.fechaDelHecho < contexto.fechaDeInicio;
  const { estado, evento } = registrado;
  if (estado === 'anterior_al_inicio') return true;
  return (estado === null || estado === 'pendiente') && planDesdeElInicio(plan, contexto, evento) === null;
}
