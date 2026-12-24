import type { CicloDto } from './ciclo.dto.js';
import type { CultivoDto } from './cultivo.dto.js';
import type { DestinoDto } from './destino.dto.js';
import type { RubroDto } from './rubro.dto.js';
import type { TipoDeLaborDto } from './tipo-de-labor.dto.js';
import type { VariedadConCultivoDto } from './variedad.dto.js';

/** Una localidad activa que se puede elegir para sembrar. */
export interface LocalidadParaElegirDto {
  id: string;
  nombre: string;
}

/** Lo que Cultivos necesita de una parcela activa para sembrarla; `localidadId` es la localidad que la contiene. */
export interface ParcelaParaSembrarDto {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  superficieUtilM2: string | null;
  activo: boolean;
}

/** Un ciclo abierto con sus parcelas, para registrar una labor sin ver montos ni pedir `ciclos.ver`. */
export interface CicloParaLaborDto {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  estado: 'planificado' | 'en_curso';
  /** La que copió el ciclo con su primera cosecha; nula si aún no tiene: rige la de la empresa. */
  baseDeLaCosecha: CicloDto['baseDeLaCosecha'];
  parcelas: Array<{ parcelaId: string; parcelaCodigo: string; parcelaNombre: string; areaSembradaM2: string }>;
}

/** Un producto que un ciclo puede cosechar, sin precios ni costos: lo que ve quien pesa. */
export interface ProductoParaCosecharDto {
  articuloId: string;
  articuloNombre: string;
  papel: 'principal' | 'coproducto' | 'subproducto';
  mermaNormalPct: string | null;
}

/** Un ciclo cerrado que todavía recibe subproductos (`costo_cero` u `otros_ingresos`, dentro de la ventana de días). */
export interface CicloCerradoParaSubproductoDto {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  fechaDeCierre: string;
  /** Para decir de qué parcela salió el subproducto. */
  parcelas: CicloParaLaborDto['parcelas'];
  baseDeLaCosecha: CicloDto['baseDeLaCosecha'];
}

/** Los productos que da el cultivo de un ciclo en curso, en el destino del ciclo o sin destino, sin repetir artículo. */
export interface ProductosDeCicloDto {
  cicloId: string;
  productos: ProductoParaCosecharDto[];
}

/** Una bodega que quien cosecha puede elegir: solo su id y nombre, sin existencias ni costos. */
export interface BodegaParaCosecharDto {
  id: string;
  nombre: string;
}

/** La bodega de la última cosecha del usuario en un ciclo con un producto, para proponerla. */
export interface UltimaBodegaDeCosechaDto {
  cicloId: string;
  articuloId: string;
  bodegaId: string;
}

/**
 * Lo que las ventanas de Cultivos ofrecen para elegir sin pedir los permisos de Parcelas ni de los catálogos de
 * Cultivos; lo que quien llama no necesita va vacío.
 */
export interface CatalogosDeCultivosDto {
  localidades: LocalidadParaElegirDto[];
  parcelas: ParcelaParaSembrarDto[];
  cultivos: CultivoDto[];
  variedades: VariedadConCultivoDto[];
  destinos: DestinoDto[];
  /** Los cultivos con productos ligados a un destino: en ellos se muestra el «Destino» del ciclo (MOD-VIS-2). */
  cultivosConDestino: string[];
  rubros: RubroDto[];
  tiposDeLabor: TipoDeLaborDto[];
  /** Los ciclos abiertos de las localidades del usuario, solo para quien ve o registra labores. */
  ciclosParaLabor: CicloParaLaborDto[];
  /** Los productos de cada ciclo en curso, solo para quien registra cosechas o pérdidas. */
  productosDeCiclos: ProductosDeCicloDto[];
  /** Los ciclos cerrados que aún reciben subproductos, solo para quien registra cosechas y si la empresa lo eligió. */
  ciclosCerradosParaSubproductos: CicloCerradoParaSubproductoDto[];
  /** Los subproductos de cada ciclo de `ciclosCerradosParaSubproductos`: de un ciclo cerrado no entra nada más. */
  productosDeCiclosCerrados: ProductosDeCicloDto[];
  /** Las bodegas de su alcance, solo para quien tiene `cultivos.cosechas.crear` (no necesita permisos de bodega). */
  bodegasParaCosechar: BodegaParaCosecharDto[];
  /** Dónde guardó su última cosecha de cada ciclo y producto, para proponer la bodega. */
  ultimasBodegasDeCosecha: UltimaBodegaDeCosechaDto[];
}
