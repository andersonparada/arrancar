import type { MovimientoDto } from '../../aplicacion/dto/movimiento.dto.js';
import { moduloMarcado } from '../../aplicacion/acciones-posibles.js';
import type { LigasDeMovimientos } from '../../aplicacion/puertos/ligas-de-movimientos.js';
import { hechosDeLaFila } from './hechos-de-movimiento.js';
import { mapeadorDeMovimiento } from './movimiento.mapeador.js';

type FilaConsultada = Parameters<typeof mapeadorDeMovimiento.aDto>[0];

/** Las filas como las ve la pantalla, sin ofrecer lo que otros módulos impiden (se les pregunta una vez por lista). */
export async function aDtosDeMovimientos(filas: FilaConsultada[], ligas: LigasDeMovimientos): Promise<MovimientoDto[]> {
  const impedidos = await ligas.impedidos(
    filas.map((fila) => ({ id: fila.id, marcadaParaModulo: moduloMarcado(hechosDeLaFila(fila)) })),
  );
  return filas.map((fila) => mapeadorDeMovimiento.aDto({ ...fila, impedidos: impedidos.get(fila.id) }));
}
