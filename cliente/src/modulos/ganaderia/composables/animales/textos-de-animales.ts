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
import { tiene, type Especie } from '../especies';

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
  nacimiento: 'Nacimiento',
  compra: 'Compra',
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
  porcino: categorias(['primeriza', 'cerda'], ['verraco']),
};

/** Las categorías que solo existen en lotes por cabezas: ningún animal las lleva. */
const CATEGORIAS_SOLO_DE_LOTE: Partial<Record<Especie, readonly string[]>> = {
  porcino: ['lechon', 'destetado', 'cerdo_de_engorde'],
  ave: ['pollo_de_engorde', 'pollita', 'polla', 'gallina', 'gallo', 'otra_ave'],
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
  lechon: 'Lechón',
};

/** Cómo se lee una categoría; una que no se conoce se muestra con su clave legible. */
export function nombreDeCategoria(categoria: string): string {
  const conocida = NOMBRES_DE_CATEGORIA[categoria];
  if (conocida) return conocida;
  const texto = categoria.replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** «Cerda: 3»: con la categoría primero no hace falta el plural de cada especie. `signo` es el de un movimiento. */
export const cabezasDeCategoria = (categoria: string, cabezas: number, signo = ''): string =>
  `${nombreDeCategoria(categoria)}: ${signo}${cabezas}`;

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

/** Las categorías de las cabezas de los lotes de esas especies: las de sus animales y las que solo van por lote. */
export function categoriasDeLotes(especies: readonly Especie[]): string[] {
  const soloDeLote = especies.flatMap((especie) => CATEGORIAS_SOLO_DE_LOTE[especie] ?? []);
  return [...new Set([...categoriasDeLasEspecies(especies), ...soloDeLote])].sort(porNombre);
}

/** Para qué puede servir un animal de la especie: la leche, solo si se ordeña (el que ya tenía se conserva). */
export function propositosPara(especie: Especie, actual?: Proposito): Record<Proposito, string> {
  const deLeche: readonly Proposito[] = tiene(especie, 'ordeno') ? [] : ['leche', 'doble_proposito'];
  const opciones = Object.entries(NOMBRES_DE_PROPOSITO).filter(
    ([valor]) => valor === actual || !deLeche.includes(valor as Proposito),
  );
  return Object.fromEntries(opciones) as Record<Proposito, string>;
}

/** Caballos, burros y mulas pueden ir solo con su nombre; los demás llevan arete. */
export const ayudaDelArete = (especie: Especie): string =>
  especie === 'equino' || especie === 'asnal' || especie === 'mular'
    ? 'Si no usa arete, déjelo vacío y escriba el nombre.'
    : 'El número del arete de la oreja. Si todavía no tiene, ponga uno provisional: SA-001, SA-002… y márquelo en el animal. Al ponerle el arete, cámbielo en su ficha.';

/** La opción de no escribir la categoría: el servidor solo la propone cuando la edad basta. */
export const opcionDeProponerCategoria = (especie: Especie): string =>
  especie === 'porcino'
    ? 'Elija una opción'
    : `Proponerla por la edad (${especie === 'bovino' || especie === 'bubalino' ? 'terneros' : 'crías'} y destetes)`;
