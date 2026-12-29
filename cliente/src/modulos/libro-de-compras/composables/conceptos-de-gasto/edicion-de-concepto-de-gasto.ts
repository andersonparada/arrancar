import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosConceptoDeGasto, ConceptoDeGasto } from '../../servicios/conceptos-de-gasto.api';

export const OPCIONES_DE_TIPO_POR_OMISION = { bien: 'Bien', servicio: 'Servicio' };

/** Lo que muestra cada campo de la ventana mientras se edita un concepto de gasto. */
export interface EdicionDeConceptoDeGasto {
  abierta: boolean;
  id: string | null;
  nombre: string;
  /** `null` en uno nuevo: la persona elige; un valor propuesto anotaba servicios como bienes. */
  tipoPorOmision: 'bien' | 'servicio' | null;
  esProductoAgropecuario: boolean;
  esActivoFijo: boolean;
  esInventario: boolean;
  noAsignableAProduccion: boolean;
  activo: boolean;
}

const CONCEPTO_DE_GASTO_NUEVO: Omit<EdicionDeConceptoDeGasto, 'abierta' | 'id'> = {
  nombre: '',
  tipoPorOmision: null,
  esProductoAgropecuario: false,
  esActivoFijo: false,
  esInventario: false,
  noAsignableAProduccion: false,
  activo: true,
};

/** La ventana abierta con los datos del concepto de gasto, o vacía si es nuevo. */
export function edicionDe(conceptoDeGasto?: ConceptoDeGasto): EdicionDeConceptoDeGasto {
  if (!conceptoDeGasto) return { abierta: true, id: null, ...CONCEPTO_DE_GASTO_NUEVO };
  return {
    abierta: true,
    id: conceptoDeGasto.id,
    nombre: textoDeEdicion(conceptoDeGasto.nombre),
    tipoPorOmision: conceptoDeGasto.tipoPorOmision,
    esProductoAgropecuario: conceptoDeGasto.esProductoAgropecuario,
    esActivoFijo: conceptoDeGasto.esActivoFijo,
    esInventario: conceptoDeGasto.esInventario,
    noAsignableAProduccion: conceptoDeGasto.noAsignableAProduccion,
    activo: conceptoDeGasto.activo,
  };
}

/** Lo que falta elegir antes de guardar, por campo. */
export const erroresDeConceptoDeGasto = ({ tipoPorOmision }: EdicionDeConceptoDeGasto): Record<string, string> =>
  tipoPorOmision ? {} : { tipoPorOmision: 'Elija si es un bien o un servicio.' };

/** Las opciones del tipo: la de «elegir» solo mientras no se haya elegido. */
export function opcionesDeTipo(elegido: EdicionDeConceptoDeGasto['tipoPorOmision']) {
  const opciones = (['bien', 'servicio'] as const).map((valor) => ({
    valor: valor as EdicionDeConceptoDeGasto['tipoPorOmision'],
    texto: OPCIONES_DE_TIPO_POR_OMISION[valor],
  }));
  return elegido ? opciones : [{ valor: null, texto: 'Elija bien o servicio' }, ...opciones];
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeConceptoDeGasto = (edicion: EdicionDeConceptoDeGasto): DatosConceptoDeGasto => ({
  nombre: edicion.nombre,
  // Antes de guardar se exige (`erroresDeConceptoDeGasto`); uno que ya existe siempre lo trae.
  tipoPorOmision: edicion.tipoPorOmision!,
  esProductoAgropecuario: edicion.esProductoAgropecuario,
  esActivoFijo: edicion.esActivoFijo,
  esInventario: edicion.esInventario,
  noAsignableAProduccion: edicion.noAsignableAProduccion,
  activo: edicion.activo,
});
