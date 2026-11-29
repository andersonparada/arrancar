import type { ContextoDeReglas, EventoParaRegla, OrigenDePartida } from '../../../dominio/hechos/plan-de-hecho.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { LIMITE_DE_REPROCESO, type DependenciasDeHechos } from './dependencias-de-hechos.js';

/**
 * Busca, entre los eventos del registro que aún no tienen hecho resuelto (sin hecho, `pendiente` o `con_error`), el alta
 * de un documento: la que contabilizaría una partida de ese origen desde el inicio de la contabilidad. Sirve para que una
 * baja que llega antes que su alta no se dé por resuelta (§5.7, pendiente 3).
 */
export class BuscadorDeAltaPendiente {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'pendientes' | 'catalogo'>) {}

  async existe(origen: OrigenDePartida, contexto: ContextoDeReglas): Promise<boolean> {
    const { pendientes, catalogo } = this.dependencias;
    const eventos = await pendientes.pendientes(catalogo.nombres, LIMITE_DE_REPROCESO);
    return eventos.some((evento) => this.esAltaDe(origen, { evento, contexto }));
  }

  /** Una regla que no sabe planear el evento (le falta un dato) no lo vuelve alta: ese error es suyo, no de la baja. */
  private esAltaDe(origen: OrigenDePartida, datos: { evento: EventoParaRegla; contexto: ContextoDeReglas }): boolean {
    const { evento, contexto } = datos;
    try {
      const plan = this.dependencias.catalogo.de(evento.nombre)?.planear(evento, contexto);
      if (plan?.tipo !== 'partida') return false;
      const { origen: propio, fechaDelHecho } = plan.partida;
      return (
        propio.modulo === origen.modulo &&
        propio.documentoId === origen.documentoId &&
        fechaDelHecho >= contexto.fechaDeInicio
      );
    } catch (error) {
      if (error instanceof ErrorEsperado) return false;
      throw error;
    }
  }
}
