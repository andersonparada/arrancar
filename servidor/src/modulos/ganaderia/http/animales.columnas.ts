import { z } from 'zod';
import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';
import {
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import type { AnimalDto } from '../aplicacion/dto/animal.dto.js';
import { categoriasDe } from '../dominio/categorias.js';
import { PROPIEDADES, PROPOSITOS, SEXOS as SEXOS_DEL_DOMINIO } from '../dominio/datos-del-animal.js';
import { ESPECIES_MANEJADAS, seLlevaPorAnimal, type Especie } from '../dominio/especies.js';
import { seLlamaPorNombre } from '../dominio/identificacion-del-animal.js';
import { nombreDeCategoria } from '../dominio/nombres-de-categoria.js';

/** El animal como sale en el Excel: con el fierro más reciente y lo que las referencias se llaman en el archivo. */
export type AnimalParaExcel = AnimalDto & {
  fierroNombre: string | null;
  areteDeLaMadre: string | null;
  areteDelPadre: string | null;
};

const SEXOS = { hembra: 'Hembra', macho: 'Macho' };
const ESPECIES: Readonly<Partial<Record<Especie, string>>> = {
  bovino: 'Bovino',
  bubalino: 'Búfalo',
  porcino: 'Cerdo',
  ovino: 'Oveja',
  caprino: 'Cabra',
  equino: 'Caballo',
  asnal: 'Burro',
  mular: 'Mula o macho',
};
const NOMBRES_DE_PROPOSITO = {
  cria: 'Cría',
  leche: 'Leche',
  doble_proposito: 'Doble propósito',
  engorde: 'Engorde',
  trabajo: 'Trabajo',
  reproductor: 'Reproductor',
  descarte: 'Descarte',
};
const NOMBRES_DE_PROPIEDAD = { propio: 'Propio', de_tercero: 'De un tercero', en_sociedad: 'En sociedad' };

const opcionesDeEspecie = (especies: readonly Especie[]) =>
  Object.fromEntries(especies.filter(seLlevaPorAnimal).map((especie) => [especie, ESPECIES[especie] ?? especie]));

const opcionesDeCategoria = (especies: readonly Especie[]) =>
  Object.fromEntries(especies.flatMap(categoriasDe).map((categoria) => [categoria, nombreDeCategoria(categoria)]));

interface OpcionesDeReferencias {
  fincas: () => Promise<OpcionDeReferencia[]>;
  potreros: () => Promise<OpcionDeReferencia[]>;
  lotes: () => Promise<OpcionDeReferencia[]>;
}

/** El arete deja de ser obligatorio si la empresa maneja animales que se llaman por su nombre. */
const columnasDeIdentidad = (especies: readonly Especie[]): Columna[] => [
  { clave: 'arete', titulo: 'Arete', requerido: !especies.some(seLlamaPorNombre), tipo: 'texto' },
  { clave: 'diio', titulo: 'DIIO', requerido: false, tipo: 'texto' },
  { clave: 'nombre', titulo: 'Nombre', requerido: false, tipo: 'texto' },
  { clave: 'especie', titulo: 'Especie', requerido: true, tipo: 'lista', opciones: opcionesDeEspecie(especies) },
  { clave: 'sexo', titulo: 'Sexo', requerido: true, tipo: 'lista', opciones: SEXOS },
  { clave: 'castrado', titulo: 'Castrado', requerido: false, tipo: 'siNo' },
  { clave: 'razaNombre', titulo: 'Raza', requerido: false, tipo: 'texto' },
  { clave: 'fechaDeNacimiento', titulo: 'Fecha de nacimiento', requerido: false, tipo: 'fecha' },
  { clave: 'nacimientoEstimado', titulo: 'Nacimiento estimado', requerido: false, tipo: 'siNo' },
  { clave: 'categoria', titulo: 'Categoría', requerido: false, tipo: 'lista', opciones: opcionesDeCategoria(especies) },
  { clave: 'proposito', titulo: 'Propósito', requerido: true, tipo: 'lista', opciones: NOMBRES_DE_PROPOSITO },
];

const columnaDeLote = (lotes: OpcionesDeReferencias['lotes']): Columna => ({
  clave: 'loteId',
  titulo: 'Lote',
  requerido: false,
  tipo: 'referencia',
  campoDeNombre: 'loteNombre',
  tambienPorCodigo: true,
  opciones: lotes,
});

const columnasDeUbicacion = ({ fincas, potreros, lotes }: OpcionesDeReferencias): Columna[] => [
  {
    clave: 'localidadId',
    titulo: 'Finca',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'localidadNombre',
    tambienPorCodigo: true,
    opciones: fincas,
  },
  {
    clave: 'parcelaId',
    titulo: 'Potrero',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'parcelaNombre',
    tambienPorCodigo: true,
    opciones: potreros,
  },
  columnaDeLote(lotes),
];

const columnasDeOrigen = (): Columna[] => [
  { clave: 'fierroNombre', titulo: 'Fierro', requerido: false, tipo: 'texto' },
  { clave: 'areteDeLaMadre', titulo: 'Arete de la madre', requerido: false, tipo: 'texto' },
  { clave: 'areteDelPadre', titulo: 'Arete del padre', requerido: false, tipo: 'texto' },
  { clave: 'padreExterno', titulo: 'Padre externo', requerido: false, tipo: 'texto' },
  { clave: 'fechaDeAlta', titulo: 'Fecha de alta', requerido: true, tipo: 'fecha' },
  { clave: 'pesoAlAltaKg', titulo: 'Peso al alta (kg)', requerido: false, tipo: 'decimal' },
  { clave: 'registroGenealogico', titulo: 'Registro genealógico', requerido: false, tipo: 'texto' },
  { clave: 'propiedad', titulo: 'Propiedad', requerido: true, tipo: 'lista', opciones: NOMBRES_DE_PROPIEDAD },
  { clave: 'propietario', titulo: 'Propietario', requerido: false, tipo: 'texto' },
  { clave: 'porcentajePropio', titulo: 'Porcentaje propio', requerido: false, tipo: 'decimal' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
];

/**
 * Las columnas del Excel del inventario inicial, en el orden de la hoja. El origen no es una columna: va fijo en
 * `inventario_inicial`. La categoría vacía solo se propone cuando la edad basta.
 */
export const columnasDeAnimales = (
  opciones: OpcionesDeReferencias,
  especies: readonly Especie[] = ESPECIES_MANEJADAS,
): Columna[] => [...columnasDeIdentidad(especies), ...columnasDeUbicacion(opciones), ...columnasDeOrigen()];

/** Lo que la hoja de instrucciones explica para cargar el hato. */
export function notasDeAnimales(especies: readonly Especie[] = ESPECIES_MANEJADAS): string[] {
  const conReses = especies.some((especie) => especie === 'bovino' || especie === 'bubalino');
  const reses =
    'Reses sin arete: escriba un número provisional distinto para cada una (SA-001, SA-002…), el mismo que le marcó al animal, y su nombre o señas.';
  return [
    ...(conReses ? [reses] : []),
    'Categoría: escríbala siempre en animales grandes. Vacía, solo se propone cuando la edad basta.',
    'Medicina reciente: si un animal tiene retiro pendiente, anótela al terminar la carga, con la fecha del alta y los días que faltan. Si no, el sistema dejaría venderlo.',
  ];
}

/** La forma de una fila del Excel; las reglas de negocio las revisa el mismo caso de uso del formulario. */
export const esquemaFilaDeAnimal = z
  .object({
    arete: textoOpcional(20),
    diio: textoOpcional(15),
    nombre: textoOpcional(60),
    especie: z.enum(ESPECIES_MANEJADAS),
    sexo: z.enum(SEXOS_DEL_DOMINIO),
    castrado: z.boolean().default(false),
    razaNombre: textoOpcional(60),
    fechaDeNacimiento: fechaOpcional(),
    nacimientoEstimado: z.boolean().default(false),
    categoria: textoOpcional(30),
    proposito: z.enum(PROPOSITOS),
    localidadId: idObligatorio(),
    parcelaId: idOpcional(),
    loteId: idOpcional(),
    fierroNombre: textoOpcional(80),
    areteDeLaMadre: textoOpcional(20),
    areteDelPadre: textoOpcional(20),
    padreExterno: textoOpcional(120),
    fechaDeAlta: fechaObligatoria(),
    pesoAlAltaKg: decimalOpcional(2),
    registroGenealogico: textoOpcional(60),
    propiedad: z.enum(PROPIEDADES),
    propietario: textoOpcional(150),
    porcentajePropio: decimalOpcional(2),
    observaciones: textoOpcional(500),
  })
  .strict();
