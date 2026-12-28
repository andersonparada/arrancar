import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  DatosDeEntrada,
  DatosDePaso,
  EntradaAMano,
  MovimientoDeLote,
  TipoDeMovimiento,
} from '../../servicios/cabezas.api';
import { NOMBRES_DE_CAUSA, NOMBRES_DE_TIPO_DE_BAJA } from '../salidas/textos-de-salidas';
import { cabezasEscritas, textoDeCabezas } from './lotes-por-cabezas';

export const NOMBRES_DE_ENTRADA: Record<EntradaAMano, string> = {
  alta_inicial: 'Inventario inicial (ya estaban en la finca)',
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

/** Cómo se lee una línea del libro: la de una baja dice cómo salieron («Muerte · Enfermedad», «Venta»…). */
export function nombreDeMovimiento({
  tipo,
  baja,
  partoId,
}: Pick<MovimientoDeLote, 'tipo' | 'baja' | 'partoId'>): string {
  if (!baja && partoId && tipo.startsWith('paso_')) return 'Destete de camada';
  if (!baja) return NOMBRES_DE_MOVIMIENTO[tipo];
  const como = NOMBRES_DE_TIPO_DE_BAJA[baja.tipo];
  return baja.causa ? `${como} · ${NOMBRES_DE_CAUSA[baja.causa]}` : como;
}

const SALIDAS: readonly TipoDeMovimiento[] = ['muerte', 'descarte', 'baja', 'paso_salida', 'traslado_salida'];

export const signoDe = (tipo: TipoDeMovimiento): '+' | '−' => (SALIDAS.includes(tipo) ? '−' : '+');

/** Las categorías de las recién nacidas: solo en ellas se ofrece «Nacieron» (el servidor lo exige también). */
const CATEGORIAS_DE_CRIA: ReadonlySet<string> = new Set([
  ...['ternera', 'ternero', 'lechon', 'cordera', 'cordero', 'cabrita', 'cabrito'],
  ...['pollo_de_engorde', 'pollita', 'otra_ave', 'potranca', 'potro', 'cria_de_burro', 'muleto'],
]);

export const admiteNacimiento = (categoria: string | null): boolean => !!categoria && CATEGORIAS_DE_CRIA.has(categoria);

/** Los motivos de una entrada para esa categoría, con el inventario inicial de primero. */
export const opcionesDeEntrada = (categoria: string | null): { valor: EntradaAMano | null; texto: string }[] => [
  { valor: null, texto: 'Elija una opción' },
  ...(Object.entries(NOMBRES_DE_ENTRADA) as [EntradaAMano, string][])
    .filter(([valor]) => valor !== 'nacimiento' || admiteNacimiento(categoria))
    .map(([valor, texto]) => ({ valor, texto })),
];

export interface EdicionDeEntrada {
  /** Nulo mientras no se elija: ningún motivo se propone. */
  tipo: EntradaAMano | null;
  fecha: string;
  categoria: string | null;
  cabezas: string;
  detalle: string;
}

export const entradaNueva = (fecha: string, categoria: string | null = null): EdicionDeEntrada => ({
  tipo: null,
  fecha,
  categoria,
  cabezas: '',
  detalle: '',
});

function erroresDeMotivo({ tipo, categoria }: EdicionDeEntrada): Record<string, string> {
  if (!tipo) return { tipo: 'Elija por qué entran.' };
  if (tipo === 'nacimiento' && !admiteNacimiento(categoria))
    return { tipo: 'Solo las crías nacen: elija otro motivo.' };
  return {};
}

export function erroresDeEntrada(edicion: EdicionDeEntrada): Record<string, string> {
  const errores = erroresDeMotivo(edicion);
  if (!edicion.fecha) errores.fecha = 'Escriba el día en que entraron.';
  if (!edicion.categoria) errores.categoria = 'Elija qué son.';
  if (!cabezasEscritas(edicion.cabezas)) errores.cabezas = 'Escriba cuántas entraron (1 o más, sin decimales).';
  if (edicion.tipo === 'otra_alta' && !edicion.detalle.trim()) errores.detalle = 'Diga de dónde salen esas cabezas.';
  return errores;
}

export const datosDeEntrada = (edicion: EdicionDeEntrada): Omit<DatosDeEntrada, 'claveDeCaptura'> => ({
  // `erroresDeEntrada` ya exigió que esté elegido.
  tipo: edicion.tipo as EntradaAMano,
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
