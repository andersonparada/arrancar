import type { MovimientoDeLaLinea } from '../../../dominio/hechos/historia-de-la-linea.js';
import {
  clasificacionesDelEvento,
  type ClasificacionDelEvento,
} from '../../../dominio/hechos/movimientos-de-la-linea.js';
import type { EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

interface Consulta {
  lineaId: string;
  /** Solo cuenta lo anterior a este evento. */
  hasta: EventoParaRegla;
  /** La apertura recogió la compra: todo fue a la transitoria. */
  compraRecogida: boolean;
}

/** Lo que las salidas y vueltas de una línea ya asentaron, con el ejercicio real de cada partida vigente. */
export class LectorDeHistoria {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'pendientes' | 'origenes'>) {}

  async movimientos({ lineaId, hasta, compraRecogida }: Consulta): Promise<MovimientoDeLaLinea[]> {
    const eventos = await this.dependencias.pendientes.clasificacionesDeLaLinea(lineaId);
    const corte = eventos.findIndex((evento) => evento.id === hasta.id);
    const movimientos: MovimientoDeLaLinea[] = [];
    for (const evento of eventos.slice(0, corte === -1 ? eventos.length : corte)) {
      for (const clasificacion of clasificacionesDelEvento(evento)) {
        if (clasificacion.lineaId !== lineaId) continue;
        const ejercicio = await this.ejercicioDeSuPartida(clasificacion, evento);
        if (ejercicio !== null) movimientos.push(movimientoDe(clasificacion, { ejercicio, compraRecogida }));
      }
    }
    return movimientos;
  }

  private async ejercicioDeSuPartida(
    { origen }: ClasificacionDelEvento,
    evento: EventoParaRegla,
  ): Promise<number | null> {
    const vigentes = await this.dependencias.origenes.vigentesDe(origen);
    const propia = vigentes.find((partida) => partida.instantanea().hechoEventoId === evento.id);
    return propia?.ejercicio ?? null;
  }
}

function movimientoDe(
  { clave, tipo, montoCentavos, aSaldosIniciales }: ClasificacionDelEvento,
  { ejercicio, compraRecogida }: { ejercicio: number; compraRecogida: boolean },
): MovimientoDeLaLinea {
  return { clave, tipo, montoCentavos, ejercicio, transitoria: compraRecogida || aSaldosIniciales };
}
