import type {
  DesgloseDelCierre,
  EntradaDelCierre,
  SalidaDelCierre,
} from '../../core/contratos/cultivos-cierres.contratos.js';
import type { RepartoDeAjusteDeCosto } from '../../core/contratos/inventarios-produccion.contratos.js';

export type { DesgloseDelCierre };

/** Lo que Inventarios repartió: por los ajustes que hizo el cierre y, sin mover costos, el deterioro. */
export interface RepartosDelCierre {
  ajustes: ReadonlyArray<RepartoDeAjusteDeCosto & { documentoId: string }>;
  deterioro: readonly RepartoDeAjusteDeCosto[];
}

function entradaDe(entradas: Map<string, EntradaDelCierre>, reparto: RepartoDeAjusteDeCosto): EntradaDelCierre {
  const { movimientoDeEntradaId, tipoDeInventario, tipoDeLaEntrada } = reparto;
  const entrada = entradas.get(movimientoDeEntradaId) ?? {
    ...{ movimientoDeEntradaId, tipoDeInventario, tipoDeLaEntrada, documentoDeAjusteId: null },
    ...{ absorbidoCentavos: 0, sinSalidaCentavos: 0, deterioroCentavos: 0 },
  };
  entradas.set(movimientoDeEntradaId, entrada);
  return entrada;
}

/** Las salidas de cada reparto, juntadas por entrada y salida. */
function salidaDe(
  salidas: Map<string, SalidaDelCierre>,
  movimientoDeEntradaId: string,
  porSalida: RepartoDeAjusteDeCosto['porSalida'][number],
): SalidaDelCierre {
  const clave = `${movimientoDeEntradaId}|${porSalida.movimientoId}`;
  const salida = salidas.get(clave) ?? {
    ...porSalida,
    movimientoDeEntradaId,
    montoCentavos: 0,
    deterioroCentavos: 0,
  };
  salidas.set(clave, salida);
  return salida;
}

/**
 * Une por entrada, y por entrada y salida, lo que Inventarios repartió del ajuste del costo y del deterioro. El deterioro de
 * una entrada es lo que sigue en bodega más lo que no tiene salida.
 */
export function desgloseDelCierre({ ajustes, deterioro }: RepartosDelCierre): DesgloseDelCierre {
  const entradas = new Map<string, EntradaDelCierre>();
  const salidas = new Map<string, SalidaDelCierre>();
  for (const reparto of ajustes) {
    const entrada = entradaDe(entradas, reparto);
    entrada.documentoDeAjusteId = reparto.documentoId;
    entrada.tipoDeInventario = reparto.tipoDeInventario;
    entrada.absorbidoCentavos += reparto.absorbidoCentavos;
    entrada.sinSalidaCentavos += reparto.sinSalidaCentavos;
    for (const parte of reparto.porSalida)
      salidaDe(salidas, reparto.movimientoDeEntradaId, parte).montoCentavos += parte.montoCentavos;
  }
  for (const reparto of deterioro) {
    entradaDe(entradas, reparto).deterioroCentavos += reparto.absorbidoCentavos + reparto.sinSalidaCentavos;
    for (const parte of reparto.porSalida)
      salidaDe(salidas, reparto.movimientoDeEntradaId, parte).deterioroCentavos += parte.montoCentavos;
  }
  return { entradas: [...entradas.values()], salidas: [...salidas.values()] };
}
