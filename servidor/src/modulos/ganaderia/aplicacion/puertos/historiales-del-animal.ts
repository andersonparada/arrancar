import type { DatosDePropiedad, MotivoDePropiedad } from '../../dominio/propiedad.js';
import type { MotivoDeCategoria } from '../../dominio/historial-de-categorias.js';
import type {
  CampoDeIdentificacion,
  CategoriaDelAnimalDto,
  MotivoDeCambioDeIdentificacion,
  PropiedadDelAnimalDto,
} from '../dto/historiales-del-animal.dto.js';

export interface NuevaCategoria {
  desde: string;
  categoria: string;
  proposito: string;
  motivo: MotivoDeCategoria;
}

export interface NuevaUbicacion {
  desde: string;
  localidadId: string;
  parcelaId: string | null;
}

export interface NuevaPropiedad extends DatosDePropiedad {
  desde: string;
  motivo: MotivoDePropiedad;
}

export interface NuevoFierroDelAnimal {
  fecha: string;
  fierroId: string | null;
  fierroAjeno: string | null;
}

export interface NuevoCambioDeIdentificacion {
  fecha: string;
  campo: CampoDeIdentificacion;
  anterior: string | null;
  nuevo: string | null;
  motivo: MotivoDeCambioDeIdentificacion;
}

/**
 * Los historiales del animal (categoría, ubicación, propiedad, fierros y cambios de identificación). Cada cambio de
 * categoría o de propiedad cierra la vigente un día antes de abrir la nueva; las copias de `animales` las escribe
 * quien llama, en la misma transacción.
 */
export interface HistorialesDelAnimal {
  categoriaVigente(animalId: string): Promise<CategoriaDelAnimalDto | null>;
  abrirCategoria(animalId: string, datos: NuevaCategoria): Promise<void>;
  cerrarCategoriaVigente(animalId: string, hasta: string): Promise<void>;
  /** Cambia la categoría de la vigencia actual sin abrir una nueva (corrección de datos de origen). */
  corregirCategoriaVigente(animalId: string, categoria: string): Promise<void>;
  /** Mueve al nuevo día de alta el inicio de la categoría, la ubicación y la propiedad con que arrancó el animal. */
  alinearAlta(animalId: string, fechaDeAlta: string): Promise<void>;
  abrirUbicacion(animalId: string, datos: NuevaUbicacion): Promise<void>;
  propiedadVigente(animalId: string): Promise<PropiedadDelAnimalDto | null>;
  abrirPropiedad(animalId: string, datos: NuevaPropiedad): Promise<void>;
  cerrarPropiedadVigente(animalId: string, hasta: string): Promise<void>;
  agregarFierro(animalId: string, datos: NuevoFierroDelAnimal): Promise<void>;
  agregarCambioDeIdentificacion(animalId: string, datos: NuevoCambioDeIdentificacion): Promise<void>;
  /** Si el animal tiene algo más que lo de su alta: cambios de identificación, de categoría, ubicación, propiedad o lote, o eventos de reproducción. */
  tieneHistoriaPosteriorAlAlta(animalId: string): Promise<boolean>;
}
