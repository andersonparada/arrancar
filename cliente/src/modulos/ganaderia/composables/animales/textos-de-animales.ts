import type {
  EstadoDelAnimal,
  MotivoDeCategoria,
  MotivoDeIdentificacion,
  MotivoDePropiedad,
  Origen,
  Propiedad,
  Proposito,
  Sexo,
} from '../../servicios/animales.api';
import type { Especie } from '../especies';

export const NOMBRES_DE_SEXO: Record<Sexo, string> = { hembra: 'Hembra', macho: 'Macho' };

export const NOMBRES_DE_PROPOSITO: Record<Proposito, string> = {
  cria: 'Cría',
  leche: 'Leche',
  doble_proposito: 'Doble propósito',
  engorde: 'Engorde',
  trabajo: 'Trabajo',
  reproductor: 'Reproductor',
  descarte: 'Descarte',
};

export const NOMBRES_DE_PROPIEDAD: Record<Propiedad, string> = {
  propio: 'Propio',
  de_tercero: 'De un tercero',
  en_sociedad: 'En sociedad',
};

export const NOMBRES_DE_ORIGEN: Record<Origen, string> = {
  inventario_inicial: 'Inventario inicial',
  otra: 'Otra alta',
  recibido_de_tercero: 'Recibido de un tercero',
};

export const NOMBRES_DE_ESTADO: Record<EstadoDelAnimal, string> = {
  en_hato: 'En el hato',
  dado_de_baja: 'Dado de baja',
};

export const NOMBRES_DE_MOTIVO_DE_CATEGORIA: Record<MotivoDeCategoria, string> = {
  alta: 'Alta',
  destete: 'Destete',
  castracion: 'Castración',
  primer_parto: 'Primer parto',
  edad: 'Por edad',
  descarte: 'Descarte',
  manual: 'Otro motivo',
};

/** Los motivos que el operador elige al reclasificar: `alta` es solo la primera categoría de cada animal. */
export const MOTIVOS_DE_RECLASIFICACION: Record<Exclude<MotivoDeCategoria, 'alta'>, string> = {
  destete: 'Destete',
  castracion: 'Castración',
  primer_parto: 'Primer parto',
  edad: 'Por edad',
  descarte: 'Descarte',
  manual: 'Otro motivo',
};

export const NOMBRES_DE_MOTIVO_DE_PROPIEDAD: Record<MotivoDePropiedad, string> = {
  alta: 'Alta',
  compra_de_la_parte: 'Compra de la parte',
  venta_de_la_parte: 'Venta de la parte',
  correccion: 'Corrección',
  otro: 'Otro motivo',
};

export const MOTIVOS_DE_IDENTIFICACION: Record<MotivoDeIdentificacion, string> = {
  perdida: 'Se perdió el arete',
  ilegible: 'Quedó ilegible',
  correccion: 'Estaba mal escrito',
  oficial: 'Arete oficial (DIIO)',
  otro: 'Otro motivo',
};

const CATEGORIAS_BOVINAS = {
  hembra: ['ternera', 'destete_hembra', 'novilla', 'vaca'],
  macho: ['ternero', 'destete_macho', 'torete', 'novillo', 'toro'],
} as const;

const categorias = (hembra: readonly string[], macho: readonly string[]) => ({ hembra, macho });

/** Las categorías de cada especie que se lleva por animal: las mismas del servidor, que valida. */
const CATEGORIAS_POR_ESPECIE: Partial<Record<Especie, Record<Sexo, readonly string[]>>> = {
  bovino: CATEGORIAS_BOVINAS,
  bubalino: CATEGORIAS_BOVINAS,
  ovino: categorias(['cordera', 'borrega', 'oveja'], ['cordero', 'borrego', 'capon', 'carnero']),
  caprino: categorias(
    ['cabrita', 'cabra_de_reemplazo', 'cabra'],
    ['cabrito', 'macho_joven', 'castrado', 'macho_cabrio'],
  ),
  equino: categorias(['potranca', 'yegua'], ['potro', 'caballo', 'semental']),
  asnal: categorias(['cria_de_burro', 'burra'], ['cria_de_burro', 'burro', 'garanon']),
  mular: categorias(['muleto', 'mula'], ['muleto', 'macho_mular']),
};

const NOMBRES_DE_CATEGORIA: Record<string, string> = {
  ternera: 'Ternera',
  destete_hembra: 'Destete (hembra)',
  novilla: 'Novilla',
  vaca: 'Vaca',
  ternero: 'Ternero',
  destete_macho: 'Destete (macho)',
  torete: 'Torete',
  novillo: 'Novillo',
  toro: 'Toro',
  capon: 'Capón',
  macho_cabrio: 'Macho cabrío',
  cria_de_burro: 'Cría de burro',
  garanon: 'Garañón',
};

/** Cómo se lee una categoría; una que no se conoce se muestra con su clave legible. */
export function nombreDeCategoria(categoria: string): string {
  const conocida = NOMBRES_DE_CATEGORIA[categoria];
  if (conocida) return conocida;
  const texto = categoria.replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const porNombre = (a: string, b: string): number => nombreDeCategoria(a).localeCompare(nombreDeCategoria(b), 'es');

/** Las categorías de la especie y el sexo, ordenadas por nombre (para el selector). */
export function categoriasPara(especie: Especie, sexo: Sexo): string[] {
  return [...(CATEGORIAS_POR_ESPECIE[especie]?.[sexo] ?? [])].sort(porNombre);
}

/** Todas las categorías de las especies dadas, sin repetir y por nombre (para filtrar el hato). */
export function categoriasDeLasEspecies(especies: readonly Especie[]): string[] {
  const todas = new Set<string>();
  for (const especie of especies) {
    for (const sexo of ['hembra', 'macho'] as const) categoriasPara(especie, sexo).forEach((c) => todas.add(c));
  }
  return [...todas].sort(porNombre);
}

/** Caballos, burros y mulas pueden ir solo con su nombre; los demás llevan arete. */
export const ayudaDelArete = (especie: Especie): string =>
  especie === 'equino' || especie === 'asnal' || especie === 'mular'
    ? 'Si no usa arete, déjelo vacío y escriba el nombre.'
    : 'El número del arete de la oreja. Si todavía no lo tiene, déjelo vacío.';
