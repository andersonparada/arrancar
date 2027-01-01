import type { AvisoDeCorreccion, ConfirmacionesDeCorreccion, EstadoDeCorreccion } from '../../dominio/correccion.js';
import type { ClaseDeProducto } from '../../dominio/productos.js';

/** Un producto del lote con lo vigente (la última corrección aprobada y las puestas al día). */
export interface ProductoDelLoteCorregible {
  productoDeOrdenId: string;
  articuloId: string;
  nombre: string;
  unidadId: string;
  unidadNombre: string;
  clase: ClaseDeProducto;
  buenaOriginal: string;
  buena: string;
  danada: string;
  precio: string | null;
  valor: string | null;
  costo: string;
  movimientoId: string;
}

export interface LoteCorregible {
  ordenId: string;
  numero: number;
  fecha: string;
  estado: string;
  bodegaDeProductoId: string;
  documentoDeEntradaId: string | null;
  anotadoPor: string | null;
  anotadoEn: string;
  /** Nada de lo que dio ha salido de la bodega. */
  sinUsar: boolean;
  /** Se toma como usado porque, sin número de lote, no se puede saber de cuál salió lo vendido. */
  usadoSinSaberlo?: boolean;
  ajusteIds: string[];
  productos: ProductoDelLoteCorregible[];
}

export interface RenglonGuardado {
  productoDeOrdenId: string;
  articuloId: string;
  nombre: string;
  unidadNombre: string;
  cantidadOriginal: string;
  cantidadAnterior: string;
  cantidadCorrecta: string;
  diferenciaEnBase: string;
  costoAnterior: string | null;
  costoNuevo: string | null;
}

export interface CorreccionGuardada {
  id: string;
  ordenId: string;
  ordenNumero: number;
  numero: number;
  estado: EstadoDeCorreccion;
  motivo: string;
  comprobacion: string | null;
  boletaArchivoId: string | null;
  creadoPor: string;
  creadoEn: string;
  loteAnotadoPor: string;
  recetaNombre: string;
  pedidaPorNombre: string | null;
  loteAnotadoPorNombre: string | null;
  resueltaPorNombre: string | null;
  resueltaEn: string | null;
  fechaDelLote: string;
  correccionesAnteriores: number;
  fechaDeAplicacion: string | null;
  documentoDeInventarioId: string | null;
  resueltaPor: string | null;
  motivoDeResolucion: string | null;
  aprobadaPorElDueno: boolean;
  autoaprobada: boolean;
  huellaDeCaptura: string;
  avisos: AvisoDeCorreccion[] | null;
  renglones: RenglonGuardado[];
}

export interface CorreccionPorAgregar {
  id: string;
  empresaId: string;
  ordenId: string;
  anio: number;
  numero: number;
  motivo: string;
  comprobacion: string;
  claveDeCaptura: string;
  huellaDeCaptura: string;
  loteAnotadoPor: string;
  renglones: Omit<
    RenglonGuardado,
    'articuloId' | 'nombre' | 'unidadNombre' | 'cantidadOriginal' | 'costoAnterior' | 'costoNuevo'
  >[];
}

export interface RenglonAplicado {
  productoDeOrdenId: string;
  cantidadAnterior: string;
  diferenciaEnBase: string;
  valorDeRepartoAnterior: string | null;
  valorDeRepartoNuevo: string | null;
  costoAnterior: string;
  costoNuevo: string;
  costoDeLaCantidad: string;
  movimientoId: string | null;
}

export interface Aprobacion {
  fecha: string;
  documentoId: string;
  usuarioId: string;
  motivo: string | null;
  aprobadaPorElDueno: boolean;
  autoaprobada: boolean;
  boletaEraObligatoria: boolean;
  avisos: AvisoDeCorreccion[];
  confirmaciones: ConfirmacionesDeCorreccion;
  renglones: RenglonAplicado[];
}

export interface Resolucion {
  usuarioId: string;
  motivo: string;
  fecha: string;
}

export interface RepositorioDeCorrecciones {
  /** El lote con sus productos; con `bloquear`, toma su fila. Nulo si no existe o no se ve. */
  lote(ordenId: string, opciones?: { bloquear: boolean }): Promise<LoteCorregible | null>;
  bloquearClave(empresaId: string, clave: string): Promise<void>;
  porClave(clave: string): Promise<CorreccionGuardada | null>;
  pendienteDelLote(ordenId: string): Promise<{ id: string; numero: number } | null>;
  agregar(correccion: CorreccionPorAgregar): Promise<void>;
  buscar(id: string, opciones?: { bloquear: boolean }): Promise<CorreccionGuardada | null>;
  listar(filtros: { estado?: EstadoDeCorreccion; ordenId?: string }): Promise<CorreccionGuardada[]>;
  ponerBoleta(id: string, archivoId: string): Promise<void>;
  aprobar(id: string, aprobacion: Aprobacion): Promise<void>;
  rechazar(id: string, resolucion: Resolucion): Promise<void>;
  /** Retirada por quien la pidió, o deshecha al anular el lote. */
  anular(id: string, resolucion: Resolucion): Promise<void>;
  /** Las puestas al día y las correcciones aprobadas del lote, de la última a la primera. */
  cambiosVigentesDelLote(ordenId: string): Promise<{ tipo: 'puesta' | 'correccion'; id: string }[]>;
}
