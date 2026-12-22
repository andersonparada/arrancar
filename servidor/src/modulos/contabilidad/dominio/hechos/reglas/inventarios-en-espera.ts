import type { PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { hayMonto } from './inventarios-comunes.js';
import { CODIGO_DE_VENTA_EN_ESPERA, DETALLE_DE_LA_VENTA, REGLA_DE_VENTA_ACTIVA } from './inventarios-ventas.js';

export const CODIGO_DE_OBRA_EN_USO = 'obra_en_uso';
const DETALLE_DE_LA_OBRA =
  'El costo cambió después de poner en uso o dar de baja el activo de la obra: ya no lo recibe. Revíselo con su contador.';

/** Lo que un cambio de costo dice de sí mismo para saber si todavía no se asienta. */
export interface CambioDeCosto {
  obrasEnUso: readonly string[];
  /** Las clases de los documentos que toca. */
  clases: readonly string[];
  fecha: string;
}

const DE_VENTA: readonly string[] = ['salida_por_venta', 'devolucion_de_venta'];

function espera({ obrasEnUso, clases }: CambioDeCosto): { codigo: string; detalle: string } | null {
  if (!REGLA_DE_VENTA_ACTIVA && clases.some((clase) => DE_VENTA.includes(clase))) {
    return { codigo: CODIGO_DE_VENTA_EN_ESPERA, detalle: DETALLE_DE_LA_VENTA };
  }
  return obrasEnUso.length > 0 ? { codigo: CODIGO_DE_OBRA_EN_USO, detalle: DETALLE_DE_LA_OBRA } : null;
}

/** Las partidas de un cambio de costo: sin monto no hay partida y, si algo no se puede asentar aún, esperan todas. */
export function planDeCambioDeCosto(partidas: readonly PartidaPlanificada[], cambio: CambioDeCosto): PlanDeHecho {
  const conMonto = partidas.filter((partida) => hayMonto(partida.lineas));
  if (conMonto.length === 0) return { tipo: 'sin_partida', fechaDelHecho: cambio.fecha };
  const pendiente = espera(cambio);
  if (pendiente) return { tipo: 'en_espera', ...pendiente, partidas: conMonto };
  return conMonto.length === 1 ? { tipo: 'partida', partida: conMonto[0]! } : { tipo: 'partidas', partidas: conMonto };
}
