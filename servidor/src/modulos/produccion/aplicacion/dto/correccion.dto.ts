import {
  avisosVisibles,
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

export interface CorreccionDto {
  id: string;
  ordenId: string;
  ordenNumero: number;
  numero: number;
  estado: EstadoDeCorreccion;
  motivo: string;
  comprobacion: string | null;
  tieneBoleta: boolean;
  pedidaPor: string;
  pedidaEn: string;
  loteAnotadoPor: string;
  fechaDelLote: string;
  /** Las del mismo lote que se aplicaron antes de esta. */
  correccionesAnteriores: number;
  /** Solo en la ficha: del día del lote a hoy. */
  diasDesdeElLote?: number;
  fechaDeAplicacion: string | null;
  motivoDeResolucion: string | null;
  aprobadaPorElDueno: boolean;
  autoaprobada: boolean;
  avisos: AvisoDeCorreccion[];
  renglones: RenglonDeCorreccionDto[];
  /** Solo en la ficha de una pendiente: se devuelve al aprobar. */
  huella?: string;
}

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
    ...{ motivo: c.motivo, comprobacion: c.comprobacion, tieneBoleta: c.boletaArchivoId !== null },
    ...{ pedidaPor: c.creadoPor, pedidaEn: c.creadoEn, loteAnotadoPor: c.loteAnotadoPor },
    ...{ fechaDelLote: c.fechaDelLote, correccionesAnteriores: c.correccionesAnteriores },
    ...{ fechaDeAplicacion: c.fechaDeAplicacion, motivoDeResolucion: c.motivoDeResolucion },
    ...{ aprobadaPorElDueno: c.aprobadaPorElDueno, autoaprobada: c.autoaprobada },
    avisos: avisosVisibles(c.avisos ?? [], veTodasLasBodegas),
    renglones: c.renglones.map((renglon) => conCostos(verCostos, renglon)),
  };
}
