import { SalidaSinReglaDelModulo } from '../errores-de-hechos.js';
import type { EventoParaRegla, LineaPlanificada } from '../plan-de-hecho.js';
import { gastoDelConcepto } from './inventarios-comunes.js';

/** Los módulos que asientan por su cuenta lo que mandan sacar de bodega: Inventarios no repite la partida. */
export const MODULOS_QUE_ASIENTAN_SU_SALIDA: readonly string[] = ['cultivos'];

/** A dónde fue una salida por consumo, tal como viaja en los eventos. */
export interface DestinoDeLaSalida {
  destino: string | null;
  conceptoDeGastoId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  moduloDeDestino?: string | null;
}

type Cuenta = Pick<LineaPlanificada, 'rol' | 'llave'>;

function cuentaDe(salida: DestinoDeLaSalida, evento: EventoParaRegla): Cuenta {
  const { destino, conceptoDeGastoId } = salida;
  if (destino === 'obra_de_activo_fijo') return { rol: 'construcciones_en_curso' };
  if (destino === 'consumo_interno' && !conceptoDeGastoId) return { rol: 'consumo_sin_concepto' };
  if (destino === 'otro_modulo' && !conceptoDeGastoId) {
    throw new SalidaSinReglaDelModulo(salida.moduloDeDestino ?? 'otro');
  }
  return gastoDelConcepto(conceptoDeGastoId, evento);
}

/** La cuenta donde queda el costo de una salida por consumo, con su centro de costo. */
export function cuentaDelConsumo(salida: DestinoDeLaSalida, evento: EventoParaRegla) {
  const { localidadId, departamentoId } = salida;
  return { ...cuentaDe(salida, evento), localidadId, departamentoId };
}

/** La cuenta de una salida especial: el retiro nunca es gasto; la donación y la muestra llevan su causa. */
export function cuentaDeLaSalidaEspecial(causa: string | null | undefined): Cuenta {
  if (causa === 'retiro_del_dueno') return { rol: 'retiros_del_propietario' };
  return { rol: 'donaciones_y_muestras', llave: causa ?? null };
}

/** Un faltante sin soporte no usa la cuenta general: sin la suya va a las pérdidas no deducibles. */
export function cuentaDelFaltante(conSoporte: boolean | null | undefined): Omit<LineaPlanificada, 'debe' | 'haber'> {
  if (conSoporte) return { rol: 'faltantes_de_inventario', llave: 'con_soporte' };
  return {
    rol: 'faltantes_de_inventario',
    llave: 'sin_soporte',
    soloLlavePropia: true,
    alternativa: { rol: 'perdidas_no_deducibles' },
  };
}
