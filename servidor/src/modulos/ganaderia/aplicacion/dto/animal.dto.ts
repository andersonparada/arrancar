import type { EstadoDelAnimal, OrigenDeAnimal, Propiedad, Proposito, Sexo } from '../../dominio/datos-del-animal.js';
import type { Especie } from '../../dominio/especies.js';
import type {
  CambioDeIdentificacionDto,
  CategoriaDelAnimalDto,
  FierroDelAnimalDto,
  PropiedadDelAnimalDto,
  UbicacionDelAnimalDto,
} from './historiales-del-animal.dto.js';

/** Animal tal como lo ve la lista del hato: sus datos y las copias de lo vigente. */
export interface AnimalDto {
  id: string;
  arete: string | null;
  diio: string | null;
  nombre: string | null;
  especie: Especie;
  sexo: Sexo;
  castrado: boolean;
  razaId: string | null;
  razaNombre: string | null;
  detalleDeRaza: string | null;
  fechaDeNacimiento: string | null;
  nacimientoEstimado: boolean;
  madreId: string | null;
  madreArete: string | null;
  padreId: string | null;
  padreArete: string | null;
  padreExterno: string | null;
  proposito: Proposito;
  categoria: string;
  localidadId: string;
  localidadNombre: string;
  parcelaId: string | null;
  parcelaNombre: string | null;
  loteId: string | null;
  loteNombre: string | null;
  origen: OrigenDeAnimal;
  propiedad: Propiedad;
  /** De quién es, si no es propio (de la propiedad vigente). */
  propietario: string | null;
  /** La parte de la empresa, si es en sociedad (de la propiedad vigente). */
  porcentajePropio: string | null;
  fechaDeAlta: string;
  detalleDeOrigen: string | null;
  registroGenealogico: string | null;
  estado: EstadoDelAnimal;
  observaciones: string | null;
}

/** Un animal de la lista del hato: sus datos y su último peso con la ganancia diaria reciente (nulos sin pesajes). */
export interface AnimalEnListaDto extends AnimalDto {
  /** Falso sin `ganaderia.pesajes.ver`: los datos de peso van nulos y no significan «sin pesar». */
  verPesos: boolean;
  ultimoPesoKg: string | null;
  fechaDelUltimoPeso: string | null;
  /** Kg por día entre el último pesaje y el más cercano a 7 días o más; nula si no hay con qué compararlo. */
  gananciaDiariaKg: number | null;
}

/** La ficha del animal: sus datos y todos sus historiales. */
export interface FichaDeAnimalDto extends AnimalDto {
  categorias: CategoriaDelAnimalDto[];
  ubicaciones: UbicacionDelAnimalDto[];
  propiedades: PropiedadDelAnimalDto[];
  fierros: FierroDelAnimalDto[];
  cambiosDeIdentificacion: CambioDeIdentificacionDto[];
}

/** Un animal anterior con el mismo DIIO (que ya salió del hato), para ofrecer abrirlo. */
export interface AnimalAnteriorDto {
  id: string;
  arete: string | null;
  estado: EstadoDelAnimal;
}

/** Un aviso que no impide guardar. */
export interface AvisoDeAnimal {
  codigo: 'diio_ya_existio' | 'potrero_sin_pastoreo';
  mensaje: string;
  /** Los animales anteriores con ese DIIO que el operador puede abrir. */
  animalesAnteriores?: AnimalAnteriorDto[];
}

/** Lo que responde dar de alta: el animal y lo que conviene avisar. */
export interface AltaDeAnimalDto {
  animal: FichaDeAnimalDto;
  avisos: AvisoDeAnimal[];
}

/** Cuántas cabezas hay de una categoría. */
export interface CabezasPorCategoriaDto {
  categoria: string;
  cantidad: number;
}

/** Con qué se filtra y busca en el hato; `texto` busca en arete, DIIO y nombre. */
export interface FiltroDeAnimales {
  texto?: string;
  localidadId?: string;
  parcelaId?: string;
  loteId?: string;
  especie?: Especie;
  categoria?: string;
  propiedad?: Propiedad;
  estado?: EstadoDelAnimal;
  /** Máximo de filas (1 a 1000); sin límite al exportar. */
  limite?: number;
  desplazamiento?: number;
}
