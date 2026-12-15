import { DESTINO_DE_OTRO_MODULO } from './documento.js';
import type { PlanDeDocumento } from './plan-de-documento.js';
import { planDeSalidaConOrigen, type SalidaConOrigenEscrita } from './salida-con-origen.js';

export interface SalidaParaOtroModuloEscrita extends SalidaConOrigenEscrita {
  /** El gasto al que Contabilidad lleva la salida (GA-1); nulo cuando el módulo la capitaliza por su cuenta (GA-2). */
  conceptoDeGastoId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
}

/**
 * Revisa la salida que ordena otro módulo para consumir lo suyo (la medicina de un lote, el alimento de un corral): es una
 * salida por consumo con destino `otro_modulo`, ligada a su origen (`modulo_de_origen` es el módulo de destino y
 * `documento_de_origen_id` su referencia), al costo del método.
 * @throws DocumentoInvalido si no hay renglones, alguna cantidad no es positiva o falta el origen.
 */
export function planDeSalidaParaOtroModulo(datos: SalidaParaOtroModuloEscrita): PlanDeDocumento {
  const plan = planDeSalidaConOrigen('salida_por_consumo', datos);
  return {
    ...plan,
    destino: DESTINO_DE_OTRO_MODULO,
    conceptoDeGastoId: datos.conceptoDeGastoId,
    localidadId: datos.localidadId,
    departamentoId: datos.departamentoId,
  };
}
