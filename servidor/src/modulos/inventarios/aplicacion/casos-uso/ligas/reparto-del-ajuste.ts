import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type {
  DiferenciaDeSalidaEnEvento,
  RepartoAjustadoEnEvento,
} from '../../../../core/contratos/inventarios.contratos.js';

export interface RepartoDelAjuste {
  /** Centavos con signo que se quedaron en lo que sigue en bodega. */
  enBodega: bigint;
  /** Centavos con signo que fueron a lo que ya había salido. */
  yaSalido: bigint;
}

export interface AjusteRegistradoEnElKardex {
  repartos: readonly RepartoAjustadoEnEvento[];
  eventosDeRecalculo: readonly EventoDominio[];
}

/** Lo que cambió el costo de las salidas ya registradas; lo que vuelve por una devolución de venta resta. */
function cambioDeLasSalidas(eventos: readonly EventoDominio[]): bigint {
  const diferencias = eventos
    .filter((evento) => evento.nombre === 'inventarios.costo_recalculado')
    .flatMap((evento) => (evento.datos as { diferencias: DiferenciaDeSalidaEnEvento[] }).diferencias);
  return diferencias.reduce((suma, d) => {
    const cambio = BigInt(d.diferenciaCentavos);
    return d.tipoOriginal ? suma - cambio : suma + cambio;
  }, 0n);
}

/**
 * A dónde fue un costo adicional o rebaja: `absorbidoCentavos` es el total de cada movimiento; lo que ya había salido
 * llega como `aResultadosCentavos` o, si la salida es del mismo día o posterior, recalculando su costo.
 */
export function repartoDelAjuste({ repartos, eventosDeRecalculo }: AjusteRegistradoEnElKardex): RepartoDelAjuste {
  const suma = (campo: 'absorbidoCentavos' | 'aResultadosCentavos') =>
    BigInt(repartos.reduce((total, reparto) => total + reparto[campo], 0));
  const yaSalido = suma('aResultadosCentavos') + cambioDeLasSalidas(eventosDeRecalculo);
  return { enBodega: suma('absorbidoCentavos') - yaSalido, yaSalido };
}
