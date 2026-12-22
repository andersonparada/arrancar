import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PartidaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { hayMonto } from './inventarios-comunes.js';
import { CODIGO_DE_VENTA_EN_ESPERA, DETALLE_DE_LA_VENTA, REGLA_DE_VENTA_ACTIVA } from './inventarios-ventas.js';

export const CODIGO_DE_OBRA_EN_USO = 'obra_en_uso';
/** Lo que un cambio de costo le toca a cada salida (positivo carga). */
export interface ParteDeSalida {
  activoFijoId: string | null;
  monto: number;
}

/** Lo que un cambio de costo dice de sí mismo para saber si todavía no se asienta. */
export interface CambioDeCosto {
  obrasEnUso: readonly string[];
  /** Las clases de los documentos que toca. */
  clases: readonly string[];
  fecha: string;
  /** Lo que se queda en bodega, lo que toca a cada salida y lo que no tiene salida. */
  importes: { inventario: number; salidas: readonly ParteDeSalida[]; sinSalida: number };
}

const DE_VENTA: readonly string[] = ['salida_por_venta', 'devolucion_de_venta'];

const quetzales = (centavos: number): string => `Q${deCentavos(centavos)}`;

/** Se detiene todo el documento, así que dice cuánto es de cada cosa: la partida manual lo cubre entero. */
function detalleDeLaObra({ obrasEnUso, importes }: CambioDeCosto): string {
  const esDeObraEnUso = ({ activoFijoId }: ParteDeSalida) => !!activoFijoId && obrasEnUso.includes(activoFijoId);
  const suma = (partes: readonly ParteDeSalida[]) => partes.reduce((total, { monto }) => total + monto, 0);
  const deLaObra = suma(importes.salidas.filter(esDeObraEnUso));
  const deLoSalido = suma(importes.salidas.filter((parte) => !esDeObraEnUso(parte))) + importes.sinSalida;
  return (
    'El costo cambió después de poner en uso o dar de baja el activo de la obra: ya no lo recibe. ' +
    `De la obra: ${quetzales(deLaObra)}; del inventario: ${quetzales(importes.inventario)}; de lo ya salido: ` +
    `${quetzales(deLoSalido)}. La partida manual cubre todo el documento: revíselo con su contador.`
  );
}

function espera(cambio: CambioDeCosto): { codigo: string; detalle: string } | null {
  const { obrasEnUso, clases } = cambio;
  if (!REGLA_DE_VENTA_ACTIVA && clases.some((clase) => DE_VENTA.includes(clase))) {
    return { codigo: CODIGO_DE_VENTA_EN_ESPERA, detalle: DETALLE_DE_LA_VENTA };
  }
  return obrasEnUso.length > 0 ? { codigo: CODIGO_DE_OBRA_EN_USO, detalle: detalleDeLaObra(cambio) } : null;
}

/** Las partidas de un cambio de costo: sin monto no hay partida y, si algo no se puede asentar aún, esperan todas. */
export function planDeCambioDeCosto(partidas: readonly PartidaPlanificada[], cambio: CambioDeCosto): PlanDeHecho {
  const conMonto = partidas.filter((partida) => hayMonto(partida.lineas));
  if (conMonto.length === 0) return { tipo: 'sin_partida', fechaDelHecho: cambio.fecha };
  const pendiente = espera(cambio);
  if (pendiente) return { tipo: 'en_espera', ...pendiente, partidas: conMonto };
  return conMonto.length === 1 ? { tipo: 'partida', partida: conMonto[0]! } : { tipo: 'partidas', partidas: conMonto };
}
