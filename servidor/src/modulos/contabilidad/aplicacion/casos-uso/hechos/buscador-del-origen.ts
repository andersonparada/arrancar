import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { mismoOrigen, partidasDeAlta, partidasDelPlan } from '../../../dominio/hechos/plan-de-hecho.js';
import { OrigenPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PartidaPlanificada,
} from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciaDelOrigen } from '../../../dominio/hechos/dependencia-del-origen.js';
import type { Partida } from '../../../dominio/partida.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** El gasto nunca se reconoció en el sistema: lo recogió la apertura o el origen se procesó sin partida a propósito. */
const ESTADOS_DE_B: Array<string | null> = ['anterior_al_inicio', 'sin_partida'];
const POR_RESOLVER: Array<string | null> = [null, 'pendiente', 'con_error'];

/** Las partidas que dicen cuándo se reconoció (`principales`) y en qué cuentas quedó (`todas`). */
export interface PartidasDelOrigen {
  principales: Partida[];
  todas: Partida[];
}

export interface HechoQueDepende {
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
}

/**
 * Encuentra las partidas que dicen cuándo se reconoció lo que ahora se reclasifica: las del documento de origen (sin las
 * accesorias, que lo corrigen pero no son su alta) o las del último cambio que volvió a cargarlo. El estado se busca por
 * la llave exacta de los datos (o por el dato de `altaPorDato`), nunca por el texto.
 */
export class BuscadorDelOrigen {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'origenes' | 'pendientes' | 'catalogo'>) {}

  /**
   * @returns las partidas vigentes, o `null` si la apertura recogió el origen o nunca se reconoció.
   * @throws OrigenPorContabilizar si todavía no se contabiliza.
   */
  async partidas(segun: DependenciaDelOrigen, hecho: HechoQueDepende): Promise<PartidasDelOrigen | null> {
    // La que quitó lo recogido por la apertura no es el alta de nada.
    const todas = await this.dependencias.origenes.vigentesDe(segun.origen);
    const vigentes = todas.filter((partida) => !partida.instantanea().deLoRecogido);
    const cambio = await this.cambioPrevio(segun, hecho.evento);
    if (cambio) {
      const delCambio = this.delCambio(cambio, { vigentes, evento: hecho.evento });
      return delCambio && { principales: delCambio, todas: delCambio };
    }
    const principales = await this.sinAccesorias(segun.origen, { vigentes, contexto: hecho.contexto });
    if (principales.length > 0) return { principales, todas: vigentes };
    const altas = await this.altasDelOrigen(segun, hecho.contexto);
    if (!altas.some((alta) => ESTADOS_DE_B.includes(alta.estado))) this.exigirResueltos(altas, hecho.evento);
    return null;
  }

  private exigirResueltos(registros: readonly EventoConEstado[], evento: EventoParaRegla): void {
    if (registros.some(({ estado }) => POR_RESOLVER.includes(estado))) throw new OrigenPorContabilizar(evento.nombre);
  }

  /** El último cambio anterior a este hecho; `null` si no lo hubo. */
  private async cambioPrevio(
    { cambioPrevio }: DependenciaDelOrigen,
    evento: EventoParaRegla,
  ): Promise<EventoConEstado | null> {
    if (!cambioPrevio) return null;
    const cambios = await this.dependencias.pendientes.conDato([cambioPrevio.evento], cambioPrevio);
    const actual = cambios.findIndex((cambio) => cambio.evento.id === evento.id);
    return cambios.slice(0, actual === -1 ? cambios.length : actual).at(-1) ?? null;
  }

  private delCambio(
    cambio: EventoConEstado,
    { vigentes, evento }: { vigentes: readonly Partida[]; evento: EventoParaRegla },
  ): Partida[] | null {
    const propias = vigentes.filter((partida) => partida.instantanea().hechoEventoId === cambio.evento.id);
    if (propias.length > 0) return propias;
    this.exigirResueltos([cambio], evento);
    return null;
  }

  /** Las vigentes que son el alta del documento, sin las accesorias ni las de lo recogido. */
  async principales(origen: OrigenDePartida, contexto: ContextoDeReglas): Promise<Partida[]> {
    const todas = await this.dependencias.origenes.vigentesDe(origen);
    const vigentes = todas.filter((partida) => !partida.instantanea().deLoRecogido);
    return this.sinAccesorias(origen, { vigentes, contexto });
  }

  /** Sin las partidas cuyo evento las planea como accesorias de este origen (se vuelve a planear cada evento). */
  private async sinAccesorias(
    origen: OrigenDePartida,
    { vigentes, contexto }: { vigentes: readonly Partida[]; contexto: ContextoDeReglas },
  ): Promise<Partida[]> {
    const ids = vigentes.flatMap((partida) => partida.instantanea().hechoEventoId ?? []);
    const eventos = await this.dependencias.pendientes.porIds(ids);
    const accesorios = new Set<string | null>(
      eventos.filter((evento) => this.soloAccesorias(origen, { evento, contexto })).map(({ id }) => id),
    );
    return vigentes.filter((partida) => !accesorios.has(partida.instantanea().hechoEventoId));
  }

  private soloAccesorias(
    origen: OrigenDePartida,
    { evento, contexto }: { evento: EventoParaRegla; contexto: ContextoDeReglas },
  ): boolean {
    const propias = this.planear(evento, contexto).filter((partida) => mismoOrigen(partida.origen, origen));
    return propias.length > 0 && propias.every((partida) => partida.accesoria);
  }

  /** Los eventos que contabilizarían la partida del origen, con el estado de su hecho. */
  private async altasDelOrigen(segun: DependenciaDelOrigen, contexto: ContextoDeReglas): Promise<EventoConEstado[]> {
    const { origen, altaPorDato } = segun;
    const { pendientes, catalogo } = this.dependencias;
    const registros = altaPorDato
      ? await pendientes.conDato([altaPorDato.evento], altaPorDato)
      : await pendientes.deDocumento(catalogo.nombres, origen.documentoId);
    const altas = registros.filter(({ evento }) =>
      partidasDeAlta({ tipo: 'partidas', partidas: this.planear(evento, contexto) }).some(({ origen: propio }) =>
        mismoOrigen(propio, origen),
      ),
    );
    return altaPorDato ? altas.slice(-1) : altas;
  }

  /** Una regla que no sabe planear el evento (le falta un dato) no arma ninguna partida. */
  private planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PartidaPlanificada[] {
    try {
      const plan = this.dependencias.catalogo.de(evento.nombre)?.planear(evento, contexto);
      return plan ? partidasDelPlan(plan) : [];
    } catch (error) {
      if (error instanceof ErrorEsperado) return [];
      throw error;
    }
  }
}
