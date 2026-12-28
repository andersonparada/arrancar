import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { AnimalEnLista } from './animales-en-lista';
import type { Especie } from '../composables/especies';

export type Sexo = 'hembra' | 'macho';
export type Proposito = 'cria' | 'leche' | 'doble_proposito' | 'engorde' | 'trabajo' | 'reproductor' | 'descarte';
export type Propiedad = 'propio' | 'de_tercero' | 'en_sociedad';
export type Origen = 'inventario_inicial' | 'nacimiento' | 'compra' | 'otra' | 'recibido_de_tercero';
export type EstadoDelAnimal = 'en_hato' | 'dado_de_baja';

/** Animal tal como lo manda el servidor en la lista del hato. */
export interface Animal {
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
  origen: Origen;
  propiedad: Propiedad;
  propietario: string | null;
  porcentajePropio: string | null;
  fechaDeAlta: string;
  detalleDeOrigen: string | null;
  registroGenealogico: string | null;
  estado: EstadoDelAnimal;
  observaciones: string | null;
}

export type { AnimalEnLista } from './animales-en-lista';

export type MotivoDeCategoria = 'alta' | 'destete' | 'castracion' | 'primer_parto' | 'edad' | 'descarte' | 'manual';
export type MotivoDePropiedad = 'alta' | 'compra_de_la_parte' | 'venta_de_la_parte' | 'correccion' | 'otro';
export type MotivoDeIdentificacion = 'perdida' | 'ilegible' | 'correccion' | 'oficial' | 'otro';

interface Periodo {
  id: string;
  desde: string;
  hasta: string | null;
}

export interface CategoriaDelAnimal extends Periodo {
  categoria: string;
  proposito: Proposito;
  motivo: MotivoDeCategoria;
}

export interface UbicacionDelAnimal extends Periodo {
  localidadId: string;
  localidadNombre: string;
  parcelaId: string | null;
  parcelaNombre: string | null;
}

export interface PropiedadDelAnimal extends Periodo {
  propiedad: Propiedad;
  propietarioId: string | null;
  propietario: string | null;
  porcentajePropio: string | null;
  motivo: MotivoDePropiedad;
}

export interface FierroDelAnimal {
  id: string;
  fecha: string;
  fierroId: string | null;
  fierroNombre: string | null;
  fierroAjeno: string | null;
}

export interface CambioDeIdentificacion {
  id: string;
  fecha: string;
  campo: 'arete' | 'diio';
  anterior: string | null;
  nuevo: string | null;
  motivo: MotivoDeIdentificacion;
}

/** El animal con todos sus historiales. */
export interface FichaDeAnimal extends Animal {
  categorias: CategoriaDelAnimal[];
  ubicaciones: UbicacionDelAnimal[];
  propiedades: PropiedadDelAnimal[];
  fierros: FierroDelAnimal[];
  cambiosDeIdentificacion: CambioDeIdentificacion[];
}

export interface AnimalAnterior {
  id: string;
  arete: string | null;
  estado: EstadoDelAnimal;
}

/** Algo que no impidió guardar pero conviene que el operador sepa. */
export interface AvisoDeAnimal {
  codigo: 'diio_ya_existio' | 'potrero_sin_pastoreo';
  mensaje: string;
  animalesAnteriores?: AnimalAnterior[];
}

export interface AltaDeAnimal {
  animal: FichaDeAnimal;
  avisos: AvisoDeAnimal[];
}

/** Con qué se filtra el hato; todo es opcional. */
export interface FiltrosDeAnimales {
  texto?: string;
  localidadId?: string;
  parcelaId?: string;
  loteId?: string;
  especie?: Especie;
  categoria?: string;
  propiedad?: Propiedad;
  limite?: number;
  desplazamiento?: number;
}

/** Cuántas cabezas hay de una categoría. */
export interface CabezasPorCategoria {
  categoria: string;
  cantidad: number;
}

/** Lo que describe a un animal: lo comparten el alta y la corrección. */
export interface DatosDeAnimal {
  nombre: string | null;
  especie: Especie;
  sexo: Sexo;
  castrado: boolean;
  razaId: string | null;
  detalleDeRaza: string | null;
  fechaDeNacimiento: string | null;
  nacimientoEstimado: boolean;
  madreId: string | null;
  padreId: string | null;
  padreExterno: string | null;
  fechaDeAlta: string;
  detalleDeOrigen: string | null;
  registroGenealogico: string | null;
  observaciones: string | null;
  categoria: string | null;
}

export interface DatosDeAltaDeAnimal extends DatosDeAnimal {
  arete: string | null;
  diio: string | null;
  origen: 'inventario_inicial' | 'otra';
  proposito: Proposito;
  localidadId: string;
  parcelaId: string | null;
  fierroId: string | null;
  fierroAjeno: string | null;
  propiedad: Propiedad;
  propietarioId: string | null;
  propietario: string | null;
  porcentajePropio: string | null;
}

export interface DatosDeReclasificacion {
  categoria: string;
  proposito: Proposito;
  fecha: string;
  motivo: Exclude<MotivoDeCategoria, 'alta'>;
}

export interface DatosDeCambioDeIdentificacion {
  campo: 'arete' | 'diio';
  nuevo: string | null;
  motivo: MotivoDeIdentificacion;
  fecha: string;
}

const RUTA = '/ganaderia/animales';

export class ApiAnimales {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar el hato e importar el inventario inicial en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar(filtros: FiltrosDeAnimales = {}) {
    return this.http.obtener<AnimalEnLista[]>(RUTA, { ...filtros });
  }

  /** Cuántas cabezas hay de cada categoría con esos filtros, contando todo el hato (no solo una página). */
  cabezasPorCategoria(filtros: FiltrosDeAnimales = {}) {
    return this.http.obtener<CabezasPorCategoria[]>(`${RUTA}/cabezas-por-categoria`, { ...filtros });
  }

  obtener(id: string) {
    return this.http.obtener<FichaDeAnimal>(`${RUTA}/${id}`);
  }

  crear(datos: DatosDeAltaDeAnimal) {
    return this.http.crear<AltaDeAnimal>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeAnimal) {
    return this.http.reemplazar<FichaDeAnimal>(`${RUTA}/${id}`, datos);
  }

  reclasificar(id: string, datos: DatosDeReclasificacion) {
    return this.http.crear<FichaDeAnimal>(`${RUTA}/${id}/reclasificaciones`, datos);
  }

  cambiarIdentificacion(id: string, datos: DatosDeCambioDeIdentificacion) {
    return this.http.crear<FichaDeAnimal>(`${RUTA}/${id}/cambios-de-identificacion`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiAnimales = new ApiAnimales(clienteHttp);
