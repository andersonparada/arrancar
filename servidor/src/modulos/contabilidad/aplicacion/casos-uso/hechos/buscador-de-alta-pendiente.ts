import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PartidaPlanificada,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { partidasDeAlta } from '../../../dominio/hechos/plan-de-hecho.js';
import { planDesdeElInicio } from '../../../dominio/hechos/plan-desde-el-inicio.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/**
 * Busca, entre los eventos del registro que aún no tienen hecho resuelto (sin hecho, `pendiente` o `con_error`), el alta
 * de un documento: la que contabilizaría una partida de ese origen desde el inicio de la contabilidad. Sirve para que una
 * baja que llega antes que su alta no se dé por resuelta (§5.7, pendiente 3).
 */
export class BuscadorDeAltaPendiente {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'pendientes' | 'catalogo'>) {}

  async existe(origen: OrigenDePartida, contexto: ContextoDeReglas): Promise<boolean> {
    return this.algunaEsAlta(await this.delDocumento(origen), { origen, contexto });
  }

  /**
   * Solo las altas que llegaron antes que ese evento: una posterior (volver a registrar lo que se deshizo) se
   * contabiliza después de él y no debe detenerlo.
   */
  async existeAntesDe(origen: OrigenDePartida, contexto: ContextoDeReglas, eventoId: string): Promise<boolean> {
    const eventos = await this.delDocumento(origen);
    const posicion = eventos.findIndex(({ id }) => id === eventoId);
    const anteriores = posicion === -1 ? eventos : eventos.slice(0, posicion);
    return this.algunaEsAlta(anteriores, { origen, contexto });
  }

  private delDocumento({ documentoId }: OrigenDePartida): Promise<EventoParaRegla[]> {
    const { pendientes, catalogo } = this.dependencias;
    return pendientes.pendientesDeDocumento(catalogo.nombres, documentoId);
  }

  private algunaEsAlta(
    eventos: readonly EventoParaRegla[],
    { origen, contexto }: { origen: OrigenDePartida; contexto: ContextoDeReglas },
  ): boolean {
    return eventos.some((evento) => this.esAltaDe(origen, { evento, contexto }));
  }

  /** Una regla que no sabe planear el evento (le falta un dato) no lo vuelve alta: ese error es suyo, no de la baja. */
  private esAltaDe(origen: OrigenDePartida, datos: { evento: EventoParaRegla; contexto: ContextoDeReglas }): boolean {
    const { evento, contexto } = datos;
    try {
      const planeado = this.dependencias.catalogo.de(evento.nombre)?.planear(evento, contexto);
      const plan = planeado && planDesdeElInicio(planeado, contexto, evento);
      return !!plan && partidasDeAlta(plan).some((partida) => this.esDelOrigen(partida, origen));
    } catch (error) {
      if (error instanceof ErrorEsperado) return false;
      throw error;
    }
  }

  private esDelOrigen({ origen: propio }: PartidaPlanificada, origen: OrigenDePartida): boolean {
    return propio.modulo === origen.modulo && propio.documentoId === origen.documentoId;
  }
}
