import {
  avisosVisibles,
  CONFIRMACION_DE,
  type AvisoDeCorreccion,
  type ConfirmacionesDeCorreccion,
  type EstadoDeCorreccion,
} from '../../dominio/correccion.js';
import type { CorreccionGuardada } from '../puertos/repositorio-de-correcciones.js';

export interface SolicitudDeCorreccion {
  claveDeCaptura: string;
  ordenId: string;
  motivo: string;
  /** Cómo se comprobó el peso. */
  comprobacion: string;
  /** Solo lo que estaba mal: lo bueno que de verdad dio, en la unidad en que se anotó. */
  productos: { articuloId: string; cantidadCorrecta: string }[];
}

export interface PedidoDeAprobacion {
  correccionId: string;
  huella: string;
  motivo: string | null;
  confirmaciones: ConfirmacionesDeCorreccion;
}

export interface VistaDeCorrecciones {
  verCostos: boolean;
  veTodasLasBodegas: boolean;
}

export interface PosibilidadDeCorregirDto {
  /** Por qué hoy no se puede corregir el lote; se dice antes de llenar nada. */
  impedimento: string | null;
  nota: string | null;
}

export interface RenglonDeCorreccionDto {
  articuloId: string;
  nombre: string;
  unidadNombre: string;
  /** Lo bueno que se anotó al hacer el lote, antes de cualquier corrección. */
  cantidadOriginal: string;
  cantidadAnterior: string;
  cantidadCorrecta: string;
  costoAnterior?: string | null;
  costoNuevo?: string | null;
}

/** `confirma` dice qué hay que marcar para aprobar, si el aviso pide algo. */
export interface AvisoDeCorreccionDto extends AvisoDeCorreccion {
  confirma?: keyof ConfirmacionesDeCorreccion;
}

export interface CorreccionDto {
  id: string;
  ordenId: string;
  ordenNumero: number;
  recetaNombre: string;
  numero: number;
  estado: EstadoDeCorreccion;
  motivo: string;
  comprobacion: string | null;
  tieneBoleta: boolean;
  pedidaPor: string;
  pedidaEn: string;
  loteAnotadoPor: string;
  pedidaPorNombre: string | null;
  loteAnotadoPorNombre: string | null;
  resueltaPorNombre: string | null;
  resueltaEn: string | null;
  fechaDelLote: string;
  /** Las del mismo lote que se aplicaron antes de esta. */
  correccionesAnteriores: number;
  /** Solo en la ficha: del día del lote a hoy. */
  diasDesdeElLote?: number;
  fechaDeAplicacion: string | null;
  motivoDeResolucion: string | null;
  aprobadaPorElDueno: boolean;
  autoaprobada: boolean;
  avisos: AvisoDeCorreccionDto[];
  renglones: RenglonDeCorreccionDto[];
  /** Solo en la ficha de una pendiente: se devuelve al aprobar. */
  huella?: string;
  /** Solo en la ficha de una pendiente: sin boleta no se aprueba. */
  boletaObligatoria?: boolean;
  /** Solo en la ficha de una pendiente: si quien mira la pidió o anotó el lote, y si aun así puede aprobarla. */
  aprobacion?: { propia: boolean; puede: boolean };
  /** Solo en la ficha de una pendiente: lo que hoy no deja aprobarla, y cómo se arregla. */
  impedimento?: string;
}

export const avisosConConfirmacion = (avisos: readonly AvisoDeCorreccion[]): AvisoDeCorreccionDto[] =>
  avisos.map((aviso) => {
    const confirma = CONFIRMACION_DE[aviso.codigo];
    return confirma ? { ...aviso, confirma } : aviso;
  });

const deQuienes = (c: CorreccionGuardada) => ({
  ...{ pedidaPor: c.creadoPor, pedidaPorNombre: c.pedidaPorNombre, pedidaEn: c.creadoEn },
  ...{ loteAnotadoPor: c.loteAnotadoPor, loteAnotadoPorNombre: c.loteAnotadoPorNombre },
  ...{ resueltaPorNombre: c.resueltaPorNombre, resueltaEn: c.resueltaEn },
});

const conCostos = (verCostos: boolean, renglon: CorreccionGuardada['renglones'][number]) => ({
  ...{ articuloId: renglon.articuloId, nombre: renglon.nombre, unidadNombre: renglon.unidadNombre },
  ...{ cantidadOriginal: renglon.cantidadOriginal, cantidadAnterior: renglon.cantidadAnterior },
  cantidadCorrecta: renglon.cantidadCorrecta,
  ...(verCostos ? { costoAnterior: renglon.costoAnterior, costoNuevo: renglon.costoNuevo } : {}),
});

/**
 * Sin `produccion.costos.ver` no viaja ningún monto; sin ver todas las bodegas, ningún aviso que hable de conteos,
 * ajustes o salidas, aunque se haya guardado al aprobar.
 */
export function correccionSegunLaVista(c: CorreccionGuardada, vista: VistaDeCorrecciones): CorreccionDto {
  const { verCostos, veTodasLasBodegas } = vista;
  return {
    ...{ id: c.id, ordenId: c.ordenId, ordenNumero: c.ordenNumero, numero: c.numero, estado: c.estado },
    ...{ recetaNombre: c.recetaNombre },
    ...{ motivo: c.motivo, comprobacion: c.comprobacion, tieneBoleta: c.boletaArchivoId !== null },
    ...deQuienes(c),
    ...{ fechaDelLote: c.fechaDelLote, correccionesAnteriores: c.correccionesAnteriores },
    ...{ fechaDeAplicacion: c.fechaDeAplicacion, motivoDeResolucion: c.motivoDeResolucion },
    ...{ aprobadaPorElDueno: c.aprobadaPorElDueno, autoaprobada: c.autoaprobada },
    avisos: avisosConConfirmacion(avisosVisibles(c.avisos ?? [], veTodasLasBodegas)),
    renglones: c.renglones.map((renglon) => conCostos(verCostos, renglon)),
  };
}
