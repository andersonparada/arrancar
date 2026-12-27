import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeEntrada, DatosDePaso, EntradaAMano, TipoDeMovimiento } from '../../servicios/cabezas.api';
import { cabezasEscritas, textoDeCabezas } from './lotes-por-cabezas';

export const NOMBRES_DE_ENTRADA: Record<EntradaAMano, string> = {
  alta_inicial: 'Ya estaban (inventario inicial)',
  nacimiento: 'Nacieron',
  recibido_de_tercero: 'Las entregó un tercero',
  otra_alta: 'Otra razón',
};

export const NOMBRES_DE_MOVIMIENTO: Record<TipoDeMovimiento, string> = {
  alta_inicial: 'Inventario inicial',
  nacimiento: 'Nacimiento',
  recibido_de_tercero: 'Recibido de un tercero',
  otra_alta: 'Otra alta',
  compra: 'Compra',
  paso_entrada: 'Llegaron de otro lote o categoría',
  traslado_entrada: 'Llegaron por traslado',
  muerte: 'Muerte',
  descarte: 'Descarte (sacrificado, no vendido)',
  baja: 'Salida (baja o venta)',
  paso_salida: 'Pasaron a otro lote o categoría',
  traslado_salida: 'Salieron por traslado',
};

const SALIDAS: readonly TipoDeMovimiento[] = ['muerte', 'descarte', 'baja', 'paso_salida', 'traslado_salida'];

export const signoDe = (tipo: TipoDeMovimiento): '+' | '−' => (SALIDAS.includes(tipo) ? '−' : '+');

export interface EdicionDeEntrada {
  tipo: EntradaAMano;
  fecha: string;
  categoria: string | null;
  cabezas: string;
  detalle: string;
}

export const entradaNueva = (fecha: string, categoria: string | null = null): EdicionDeEntrada => ({
  tipo: 'nacimiento',
  fecha,
  categoria,
  cabezas: '',
  detalle: '',
});

export function erroresDeEntrada(edicion: EdicionDeEntrada): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.fecha) errores.fecha = 'Escriba el día en que entraron.';
  if (!edicion.categoria) errores.categoria = 'Elija qué son.';
  if (!cabezasEscritas(edicion.cabezas)) errores.cabezas = 'Escriba cuántas entraron (1 o más, sin decimales).';
  if (edicion.tipo === 'otra_alta' && !edicion.detalle.trim()) errores.detalle = 'Diga de dónde salen esas cabezas.';
  return errores;
}

export const datosDeEntrada = (edicion: EdicionDeEntrada): Omit<DatosDeEntrada, 'claveDeCaptura'> => ({
  tipo: edicion.tipo,
  fecha: edicion.fecha,
  categoria: edicion.categoria ?? '',
  cabezas: cabezasEscritas(edicion.cabezas) ?? 0,
  pesoTotalKg: null,
  detalle: textoONulo(edicion.detalle),
});

export interface EdicionDePaso {
  fecha: string;
  categoria: string | null;
  cabezas: string;
  loteDestinoId: string | null;
  /** `null`: siguen siendo lo mismo. */
  categoriaDestino: string | null;
}

export const pasoNuevo = (fecha: string, categoria: string | null, loteId: string): EdicionDePaso => ({
  fecha,
  categoria,
  cabezas: '',
  loteDestinoId: loteId,
  categoriaDestino: null,
});

function errorDeCantidad(edicion: EdicionDePaso, quedan: number): string | null {
  const cabezas = cabezasEscritas(edicion.cabezas);
  if (!cabezas) return 'Escriba cuántas pasan (1 o más, sin decimales).';
  return edicion.categoria && cabezas > quedan ? `Solo quedan ${textoDeCabezas(quedan)}.` : null;
}

const noCambiaNada = (edicion: EdicionDePaso, loteId: string): boolean =>
  edicion.loteDestinoId === loteId && (!edicion.categoriaDestino || edicion.categoriaDestino === edicion.categoria);

/** Los errores del paso; `quedan` son las cabezas de la categoría elegida. */
export function erroresDePaso(edicion: EdicionDePaso, loteId: string, quedan: number): Record<string, string> {
  const errores: Record<string, string> = {};
  const cantidad = errorDeCantidad(edicion, quedan);
  if (!edicion.fecha) errores.fecha = 'Escriba el día.';
  if (!edicion.categoria) errores.categoria = 'Elija cuáles pasan.';
  if (cantidad) errores.cabezas = cantidad;
  if (!edicion.loteDestinoId) errores.loteDestinoId = 'Elija a qué lote pasan.';
  if (noCambiaNada(edicion, loteId))
    errores.categoriaDestino = 'Dentro del mismo lote, elija la categoría a la que cambian.';
  return errores;
}

export const datosDePaso = (edicion: EdicionDePaso): Omit<DatosDePaso, 'claveDeCaptura'> => ({
  loteDestinoId: edicion.loteDestinoId ?? '',
  fecha: edicion.fecha,
  categoria: edicion.categoria ?? '',
  categoriaDestino: edicion.categoriaDestino,
  cabezas: cabezasEscritas(edicion.cabezas) ?? 0,
});
