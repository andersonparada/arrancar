import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SeHace } from '../../../dominio/receta.js';
import type { VentasParaRecetas } from '../../puertos/ventas-para-recetas.js';

interface Cambio {
  articuloId: string;
  seHace: SeHace;
  /** Falso: quien lo pide no puede editar productos, solo se le avisa. */
  aplicar: boolean;
}

/** Cambia cómo se descargan los productos de Ventas según la forma de la receta, y dice qué pasó. */
export async function avisosDeProductos(
  ventas: VentasParaRecetas,
  operador: Operador,
  { articuloId, seHace, aplicar }: Cambio,
): Promise<string[]> {
  const descarga = seHace === 'al_vender' ? ('receta' as const) : ('existencia' as const);
  const productos = await ventas.cambiarDescarga(operador, { articuloId, descarga, aplicar });
  if (productos.length === 0) return [];
  const nombres = productos.map((nombre) => `«${nombre}»`).join(', ');
  if (!aplicar) return [`Falta cambiar en Productos cómo se descarga ${nombres}.`];
  return [`En Productos se cambió cómo se descarga ${nombres}.`];
}
