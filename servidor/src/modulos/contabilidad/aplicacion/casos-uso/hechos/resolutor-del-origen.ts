import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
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

const POR_RESOLVER = [null, 'pendiente', 'con_error'];

/**
 * Completa el Haber de una partida que depende de otra (`segunElOrigen`) con lo que de verdad pasó con el documento de
 * origen, nunca deduciéndolo de las fechas (dictamen del 2026-12-21):
 * - A: el origen tiene partida vigente: se compara el ejercicio de su fecha del hecho con el de la partida;
 * - B: el origen quedó `anterior_al_inicio` (lo recogió la apertura), o no se sabe dónde quedó: a la transitoria;
 * - C: el hecho del origen está pendiente o con error: la partida espera.
 */
export class ResolutorDelOrigen {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'origenes' | 'pendientes' | 'catalogo'>) {}

  /** @throws OrigenPorContabilizar si el origen aún no se contabiliza (caso C). */
  async completar(
    plan: PartidaPlanificada,
    datos: { evento: EventoParaRegla; contexto: ContextoDeReglas },
  ): Promise<PartidaPlanificada> {
    const { segunElOrigen } = plan;
    if (!segunElOrigen) return plan;
    const haber = await this.haberDe(segunElOrigen, datos);
    if (!haber) return plan;
    return { ...plan, lineas: [...plan.lineas.filter((linea) => linea.debe > 0), ...haber] };
  }

  /** Las líneas de Haber de los casos B o de un ejercicio anterior; `null` si queda el del mismo ejercicio. */
  private async haberDe(
    segun: DependenciaDelOrigen,
    datos: { evento: EventoParaRegla; contexto: ContextoDeReglas },
  ): Promise<LineaPlanificada[] | null> {
    const fecha = await this.fechaDeLaPartidaDelOrigen(segun.origen);
    if (fecha) return Number(fecha.slice(0, 4)) < segun.ejercicio ? segun.ejercicioAnterior : null;
    const altas = await this.altasDelOrigen(segun.origen, datos.contexto);
    if (altas.some((alta) => alta.estado === 'anterior_al_inicio')) return segun.recogidoPorLaApertura;
    if (altas.some((alta) => POR_RESOLVER.includes(alta.estado))) throw new OrigenPorContabilizar(datos.evento.nombre);
    return segun.recogidoPorLaApertura;
  }

  private async fechaDeLaPartidaDelOrigen(origen: OrigenDePartida): Promise<string | null> {
    const fechas = (await this.dependencias.origenes.vigentesDe(origen)).map((p) => p.instantanea().fechaDelHecho);
    return fechas.length === 0 ? null : fechas.sort()[0]!;
  }

  /** Los eventos que contabilizarían la partida del origen, con el estado de su hecho. */
  private async altasDelOrigen(origen: OrigenDePartida, contexto: ContextoDeReglas): Promise<EventoConEstado[]> {
    const { pendientes, catalogo } = this.dependencias;
    const registros = await pendientes.deDocumento(catalogo.nombres, origen.documentoId);
    return registros.filter(({ evento }) => this.esAltaDe(origen, evento, contexto));
  }

  /** Una regla que no sabe planear el evento (le falta un dato) no lo vuelve alta. */
  private esAltaDe(origen: OrigenDePartida, evento: EventoParaRegla, contexto: ContextoDeReglas): boolean {
    try {
      const plan = this.dependencias.catalogo.de(evento.nombre)?.planear(evento, contexto);
      if (plan?.tipo !== 'partida' || plan.partida.soloConPartidaVigente) return false;
      const propio = plan.partida.origen;
      return propio.modulo === origen.modulo && propio.documentoId === origen.documentoId;
    } catch (error) {
      if (error instanceof ErrorEsperado) return false;
      throw error;
    }
  }
}
