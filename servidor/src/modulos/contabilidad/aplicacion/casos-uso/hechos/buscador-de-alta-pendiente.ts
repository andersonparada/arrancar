import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PartidaPlanificada,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { planDesdeElInicio } from '../../../dominio/hechos/plan-de-hecho.js';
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
    const { pendientes, catalogo } = this.dependencias;
    const eventos = await pendientes.pendientesDeDocumento(catalogo.nombres, origen.documentoId);
    return eventos.some((evento) => this.esAltaDe(origen, { evento, contexto }));
  }

  /** Una regla que no sabe planear el evento (le falta un dato) no lo vuelve alta: ese error es suyo, no de la baja. */
  private esAltaDe(origen: OrigenDePartida, datos: { evento: EventoParaRegla; contexto: ContextoDeReglas }): boolean {
    const { evento, contexto } = datos;
    try {
      const planeado = this.dependencias.catalogo.de(evento.nombre)?.planear(evento, contexto);
      const plan = planeado && planDesdeElInicio(planeado, contexto, evento);
      return plan?.tipo === 'partida' && this.esAltaDelOrigen(plan.partida, origen);
    } catch (error) {
      if (error instanceof ErrorEsperado) return false;
      throw error;
    }
  }

  /** Una partida que solo se arma sobre una vigente (reclasificación) no es el alta: depende de ella. */
  private esAltaDelOrigen(partida: PartidaPlanificada, origen: OrigenDePartida): boolean {
    const { origen: propio } = partida;
    return (
      !partida.soloConPartidaVigente && propio.modulo === origen.modulo && propio.documentoId === origen.documentoId
    );
  }
}
