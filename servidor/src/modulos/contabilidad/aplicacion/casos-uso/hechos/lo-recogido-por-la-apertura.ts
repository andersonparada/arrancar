import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { despuesDeArmar } from '../../../dominio/hechos/momento-de-la-apertura.js';
import {
  mismoOrigen,
  partidasDeAlta,
  planDesdeElInicio,
  type ContextoDeReglas,
  type EventoParaRegla,
  type OrigenDePartida,
  type PartidaPlanificada,
  type PlanDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** El último estado de un documento que la apertura trajo: el evento que lo dejó así y sus partidas. */
export interface Recogido {
  evento: EventoParaRegla;
  partidas: PartidaPlanificada[];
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
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'pendientes' | 'catalogo'>) {}

  async de(origen: OrigenDePartida, pedido: Pedido): Promise<Recogido | null> {
    const ultimo = (await this.estados(origen, pedido)).at(-1);
    if (!ultimo || !quedoEnLaApertura(ultimo, pedido.contexto)) return null;
    return { evento: ultimo.registrado.evento, partidas: ultimo.partidas };
  }

  private async estados(origen: OrigenDePartida, pedido: Pedido): Promise<EstadoDelDocumento[]> {
    const { pendientes, catalogo } = this.dependencias;
    const todos = await pendientes.queMencionan(catalogo.nombres, origen.documentoId);
    const { numero = Number.MAX_SAFE_INTEGER, id } = pedido.evento;
    const previos = todos.filter(({ evento }) => evento.id !== id && (evento.numero ?? 0) < numero);
    return previos.flatMap((registrado) => this.estadoQueDeja(registrado, { origen, contexto: pedido.contexto }) ?? []);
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
