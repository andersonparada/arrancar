import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

/** El dato que el servidor pide y que solo se escribe en la ventana de cerrar. */
export type DatoQueFalta =
  | { tipo: 'valorDeRenta'; contratoId: string; numero: number; producto: string; unidad: string }
  | { tipo: 'precio'; articuloId: string; producto: string; unidad: string | null };

const texto = (valor: unknown, predeterminado: string): string =>
  typeof valor === 'string' && valor !== '' ? valor : predeterminado;

function precioQueFalta(detalles: Record<string, unknown>): DatoQueFalta | null {
  if (typeof detalles.articuloId !== 'string') return null;
  const unidad = texto(detalles.unidad, '');
  return {
    ...{ tipo: 'precio', articuloId: detalles.articuloId, producto: texto(detalles.nombre, 'el producto') },
    unidad: unidad === '' ? null : unidad,
  };
}

/**
 * Si el error de la propuesta pide el valor de mercado de una renta o el precio en finca de un producto, dice cuál
 * (con `detalles.contratoId` o `detalles.articuloId`) para ofrecer el campo en la misma ventana; si no, `null`.
 */
export function datoQueFalta(error: unknown): DatoQueFalta | null {
  if (!(error instanceof ErrorApi)) return null;
  const detalles = (error.detalles ?? {}) as Record<string, unknown>;
  if (error.codigo === 'renta_sin_valor_para_ajustar' && typeof detalles.contratoId === 'string')
    return {
      ...{ tipo: 'valorDeRenta', contratoId: detalles.contratoId, numero: Number(detalles.numero) || 0 },
      ...{ producto: texto(detalles.articuloNombre, 'la renta'), unidad: texto(detalles.unidad, 'unidad') },
    };
  if (error.codigo === 'precio_de_referencia_faltante_al_cerrar') return precioQueFalta(detalles);
  return null;
}
