import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { Rubro } from '../../servicios/rubros.api';
import type { DatosTipoDeLabor, TipoDeLabor } from '../../servicios/tipos-de-labor.api';

/** Lo que muestra cada campo de la ventana mientras se edita un tipo de labor. */
export interface EdicionDeTipoDeLabor {
  abierta: boolean;
  id: string | null;
  nombre: string;
  rubroId: string | null;
  aplicaInsumos: boolean;
  esCosecha: boolean;
  esTransformacion: boolean;
  unidadSugerida: string;
  activo: boolean;
}

const TIPO_DE_LABOR_NUEVO: Omit<EdicionDeTipoDeLabor, 'abierta' | 'id'> = {
  nombre: '',
  rubroId: null,
  aplicaInsumos: false,
  esCosecha: false,
  esTransformacion: false,
  unidadSugerida: '',
  activo: true,
};

/** La ventana abierta con los datos del tipo de labor, o vacía si es nuevo. */
export function edicionDe(tipoDeLabor?: TipoDeLabor): EdicionDeTipoDeLabor {
  if (!tipoDeLabor) return { abierta: true, id: null, ...TIPO_DE_LABOR_NUEVO };
  return {
    abierta: true,
    id: tipoDeLabor.id,
    nombre: textoDeEdicion(tipoDeLabor.nombre),
    rubroId: tipoDeLabor.rubroId,
    aplicaInsumos: tipoDeLabor.aplicaInsumos,
    esCosecha: tipoDeLabor.esCosecha,
    esTransformacion: tipoDeLabor.esTransformacion,
    unidadSugerida: textoDeEdicion(tipoDeLabor.unidadSugerida),
    activo: tipoDeLabor.activo,
  };
}

/**
 * El rubro que conviene activar junto con la labor: cuando la labor queda recién activada (nueva o que estaba inactiva)
 * y su rubro está inactivo.
 */
export function rubroPorActivar(
  edicion: Pick<EdicionDeTipoDeLabor, 'activo' | 'rubroId'>,
  estabaActiva: boolean,
  rubros: readonly Rubro[],
): Rubro | null {
  if (!edicion.activo || estabaActiva) return null;
  return rubros.find((rubro) => rubro.id === edicion.rubroId && !rubro.activo) ?? null;
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeTipoDeLabor = (edicion: EdicionDeTipoDeLabor): DatosTipoDeLabor => ({
  nombre: edicion.nombre,
  rubroId: edicion.rubroId ?? '',
  aplicaInsumos: edicion.aplicaInsumos,
  esCosecha: edicion.esCosecha,
  esTransformacion: edicion.esTransformacion,
  unidadSugerida: textoONulo(edicion.unidadSugerida),
  activo: edicion.activo,
});
