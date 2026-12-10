import type { OrigenDeAnimal, Proposito } from '../../dominio/datos-del-animal.js';
import type { MotivoDeCategoria } from '../../dominio/historial-de-categorias.js';
import type { MetodoDePesaje } from '../../dominio/pesaje.js';
import type { DatosDePropiedad, MotivoDePropiedad } from '../../dominio/propiedad.js';
import type { AnimalDto } from './animal.dto.js';
import type { CampoDeIdentificacion, MotivoDeCambioDeIdentificacion } from './historiales-del-animal.dto.js';

type Descriptivos = Pick<
  AnimalDto,
  | 'nombre'
  | 'razaId'
  | 'detalleDeRaza'
  | 'madreId'
  | 'padreId'
  | 'padreExterno'
  | 'registroGenealogico'
  | 'observaciones'
>;

type DeControl = Pick<
  AnimalDto,
  'especie' | 'sexo' | 'castrado' | 'fechaDeNacimiento' | 'nacimientoEstimado' | 'fechaDeAlta' | 'detalleDeOrigen'
>;

/**
 * Lo que se recibe para dar de alta un animal (inventario inicial u otra alta; el ganado ajeno se da de alta con su
 * propiedad). Sin `categoria`, el dominio la propone por la edad; con ella, la persona la confirma.
 */
export interface SolicitudDeAltaDeAnimal extends Descriptivos, DeControl, DatosDePropiedad {
  arete: string | null;
  diio: string | null;
  /** `compra` solo lo pone el caso de uso de la compra (con su `compra_id`); el formulario y el Excel mandan los otros dos. */
  origen: Extract<OrigenDeAnimal, 'inventario_inicial' | 'otra' | 'compra'>;
  categoria: string | null;
  proposito: Proposito;
  localidadId: string;
  parcelaId: string | null;
  fierroId: string | null;
  fierroAjeno: string | null;
  /** El lote en que entra desde su fecha de alta, si ya se sabe. */
  loteId?: string | null;
  /** El peso del día del alta, si se conoce: crea el primer pesaje del animal. */
  pesoAlAltaKg?: string | null;
  /** Cómo se obtuvo ese peso; `estimado` si no se dice. */
  metodoDelPesoAlAlta?: MetodoDePesaje | null;
}

/**
 * Lo que se recibe para corregir un animal. El arete y el DIIO tienen su propio cambio. Si el sexo o la especie dejan
 * a la categoría sin sentido, `categoria` la corrige en el mismo paso (es una corrección, no una reclasificación).
 */
export interface SolicitudDeEdicionDeAnimal extends Descriptivos, DeControl {
  categoria: string | null;
}

export interface SolicitudDeCambioDeIdentificacion {
  campo: CampoDeIdentificacion;
  nuevo: string | null;
  motivo: MotivoDeCambioDeIdentificacion;
  fecha: string;
}

export interface SolicitudDeReclasificacion {
  categoria: string;
  proposito: Proposito;
  fecha: string;
  motivo: Exclude<MotivoDeCategoria, 'alta'>;
}

export interface SolicitudDeFierroDeAnimal {
  fierroId: string | null;
  fierroAjeno: string | null;
  fecha: string;
}

export interface SolicitudDeCambioDePropiedad extends DatosDePropiedad {
  fecha: string;
  motivo: Exclude<MotivoDePropiedad, 'alta'>;
}
