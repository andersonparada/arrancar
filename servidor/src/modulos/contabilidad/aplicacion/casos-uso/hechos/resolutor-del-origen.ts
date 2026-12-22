import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { partidasDeAlta } from '../../../dominio/hechos/plan-de-hecho.js';
import { OrigenPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  LineaPlanificada,
  OrigenDePartida,
  PartidaPlanificada,
} from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciaDelOrigen } from '../../../dominio/hechos/dependencia-del-origen.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** El gasto nunca se reconoció en el sistema: lo recogió la apertura o el origen se procesó sin partida a propósito. */
const ESTADOS_DE_B: Array<string | null> = ['anterior_al_inicio', 'sin_partida'];
const POR_RESOLVER: Array<string | null> = [null, 'pendiente', 'con_error'];

/**
 * Completa el Haber de una partida que depende de otra (`segunElOrigen`) con lo que de verdad pasó con el documento de
 * origen, nunca deduciéndolo de las fechas (dictamen del 2026-12-21):
 * - A: el origen tiene partida vigente: se compara el ejercicio de su fecha de efecto (el menor entre las vigentes) con el
 *   de la fecha en que de verdad queda la partida de la asignación (`primerDiaAbierto`);
 * - B: el origen quedó `anterior_al_inicio` (lo recogió la apertura) o `sin_partida` (nunca se reconoció su gasto), o no se
 *   sabe dónde quedó: a la transitoria (`apertura_por_regularizar`; P-2 = a);
 * - C: el hecho del origen no existe, está pendiente o con error: la partida espera.
 * El estado del origen se busca por la llave exacta de sus datos (o por el dato de `altaPorDato`), nunca por el texto.
 */
export class ResolutorDelOrigen {
  constructor(
    private readonly dependencias: Pick<DependenciasDeHechos, 'origenes' | 'pendientes' | 'catalogo' | 'calendario'>,
  ) {}

  /** @throws OrigenPorContabilizar si el origen aún no se contabiliza (caso C). */
  async completar(
    plan: PartidaPlanificada,
    datos: { evento: EventoParaRegla; contexto: ContextoDeReglas },
  ): Promise<PartidaPlanificada> {
    const { segunElOrigen } = plan;
    if (!segunElOrigen) return plan;
    const haber = await this.haberDe(segunElOrigen, { ...datos, fechaDelHecho: plan.fechaDelHecho });
    if (!haber) return plan;
    return { ...plan, lineas: [...plan.lineas.filter((linea) => linea.debe > 0), ...haber] };
  }

  /** Las líneas de Haber de los casos B o de un ejercicio anterior; `null` si queda el del mismo ejercicio. */
  private async haberDe(
    segun: DependenciaDelOrigen,
    datos: { evento: EventoParaRegla; contexto: ContextoDeReglas; fechaDelHecho: string },
  ): Promise<LineaPlanificada[] | null> {
    const ejercicioDelOrigen = await this.ejercicioDelOrigen(segun.origen);
    if (ejercicioDelOrigen !== null) {
      const ejercicioDeLaAsignacion = await this.ejercicioDondeQueda(datos.fechaDelHecho);
      return ejercicioDelOrigen < ejercicioDeLaAsignacion ? segun.ejercicioAnterior : null;
    }
    const altas = await this.altasDelOrigen(segun, datos.contexto);
    if (altas.some((alta) => ESTADOS_DE_B.includes(alta.estado))) return segun.recogidoPorLaApertura;
    if (altas.some((alta) => POR_RESOLVER.includes(alta.estado))) throw new OrigenPorContabilizar(datos.evento.nombre);
    return segun.recogidoPorLaApertura;
  }

  /** El menor ejercicio de efecto entre las partidas vigentes del origen; `null` si no tiene ninguna. */
  private async ejercicioDelOrigen(origen: OrigenDePartida): Promise<number | null> {
    const ejercicios = (await this.dependencias.origenes.vigentesDe(origen)).map((partida) => partida.ejercicio);
    return ejercicios.length === 0 ? null : Math.min(...ejercicios);
  }

  /** El año de la fecha en que la partida de la asignación queda de verdad (el primer día abierto). */
  private async ejercicioDondeQueda(fechaDelHecho: string): Promise<number> {
    return Number((await this.dependencias.calendario.primerDiaAbierto(fechaDelHecho)).slice(0, 4));
  }

  /** Los eventos que contabilizarían la partida del origen, con el estado de su hecho. */
  private async altasDelOrigen(segun: DependenciaDelOrigen, contexto: ContextoDeReglas): Promise<EventoConEstado[]> {
    const { origen, altaPorDato } = segun;
    const { pendientes, catalogo } = this.dependencias;
    const registros = altaPorDato
      ? await pendientes.conDato([altaPorDato.evento], altaPorDato)
      : await pendientes.deDocumento(catalogo.nombres, origen.documentoId);
    const altas = registros.filter(({ evento }) => this.esAltaDe(origen, evento, contexto));
    return altaPorDato ? altas.slice(-1) : altas;
  }

  /** Una regla que no sabe planear el evento (le falta un dato) no lo vuelve alta. */
  private esAltaDe(origen: OrigenDePartida, evento: EventoParaRegla, contexto: ContextoDeReglas): boolean {
    try {
      const plan = this.dependencias.catalogo.de(evento.nombre)?.planear(evento, contexto);
      return (
        !!plan &&
        partidasDeAlta(plan).some(
          ({ origen: propio }) => propio.modulo === origen.modulo && propio.documentoId === origen.documentoId,
        )
      );
    } catch (error) {
      if (error instanceof ErrorEsperado) return false;
      throw error;
    }
  }
}
