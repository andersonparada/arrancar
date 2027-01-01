import type { DestinoDeSalidaEnEvento } from '../../../../core/contratos/inventarios.contratos.js';
import { SalidaSinReglaDelModulo } from '../errores-de-hechos.js';
import { MARCAS_DE_LINEA } from '../haber-del-origen.js';
import type { EventoParaRegla, LineaPlanificada } from '../plan-de-hecho.js';
import { gastoDelConcepto } from './inventarios-comunes.js';

/** Los módulos que asientan por su cuenta lo que mandan sacar de bodega: Inventarios no repite la partida. */
export const MODULOS_QUE_ASIENTAN_SU_SALIDA: readonly string[] = ['cultivos', 'produccion'];

/** Los que además publican lo que un recálculo cambia en lo que sacaron: Inventarios tampoco repite esa partida. */
export const MODULOS_QUE_ASIENTAN_SUS_RECALCULOS: readonly string[] = ['cultivos', 'produccion'];

/** A dónde fue una salida por consumo, tal como viaja en los eventos. */
export interface DestinoDeLaSalida {
  destino: string | null;
  conceptoDeGastoId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  moduloDeDestino?: string | null;
}

type Cuenta = Omit<LineaPlanificada, 'debe' | 'haber'>;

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
  if (conSoporte) {
    const descripcion = MARCAS_DE_LINEA.faltanteConSoporte;
    return { rol: 'faltantes_de_inventario', llave: 'con_soporte', descripcion };
  }
  return {
    rol: 'faltantes_de_inventario',
    llave: 'sin_soporte',
    descripcion: MARCAS_DE_LINEA.faltanteSinSoporte,
    soloLlavePropia: true,
    alternativa: { rol: 'perdidas_no_deducibles' },
  };
}

/** La merma normal va al costo de ventas, en su cuenta; sin enlace propio, a la de costo de ventas de su tipo. */
export function cuentaDeLaMerma(tipo: string | null | undefined): Cuenta {
  return { rol: 'merma_normal', alternativa: { rol: 'costo_de_ventas', llave: tipo ?? null } };
}

/** El rol donde queda el costo de lo que un módulo sin partida propia sacó sin decir su concepto. */
const CUENTA_POR_MODULO: Readonly<Record<string, Cuenta['rol']>> = {
  cultivos: 'variacion_de_produccion_agricola',
  produccion: 'variacion_de_produccion',
};

/**
 * La variación de quien produjo lo que cambia de costo. Es lista aparte: lo que Producción produjo se ajusta siempre
 * en la cuenta de cada salida, porque su variación es solo de lo que ella consumió.
 */
const VARIACION_DE_LO_PRODUCIDO: Readonly<Record<string, Cuenta['rol']>> = {
  cultivos: 'variacion_de_produccion_agricola',
};

interface OpcionesDelDestino {
  evento: EventoParaRegla;
  /** `costo_de_ventas` manda al costo de ventas lo que un flete o rebaja encuentra ya salido. */
  ajuste: 'segun_destino' | 'costo_de_ventas';
  /** El módulo que produjo lo que cambia de costo (el cierre de un ciclo, p. ej.); un flete del usuario no lo lleva. */
  moduloQueAjusta?: string;
  /** Lo que la empresa decidió para lo producido que otro módulo ya sacó; sin él, la variación. */
  ajusteDeLoProducido?: 'variacion' | 'cuenta_del_destino';
}

/**
 * La salida que ordenó otro módulo. La de un módulo con cuenta propia va siempre a ella (la toma de ahí al asentar lo
 * suyo). Lo que un módulo productor ajusta va a la cuenta de quien produjo, salvo que la empresa prefiera la del destino.
 */
function cuentaDelOtroModulo(salida: DestinoDeSalidaEnEvento, opciones: OpcionesDelDestino): Cuenta {
  const propia = CUENTA_POR_MODULO[salida.moduloDeOrigen ?? ''];
  if (propia) return { rol: propia };
  const prefiereElDestino = opciones.ajusteDeLoProducido === 'cuenta_del_destino' && salida.conceptoDeGastoId;
  return (prefiereElDestino ? null : cuentaDeQuienProdujo(opciones)) ?? cuentaDelConcepto(salida, opciones.evento);
}

function cuentaDeQuienProdujo({ moduloQueAjusta }: OpcionesDelDestino): Cuenta | null {
  const rol = VARIACION_DE_LO_PRODUCIDO[moduloQueAjusta ?? ''];
  return rol ? { rol } : null;
}

/** @throws SalidaSinReglaDelModulo */
function cuentaDelConcepto(salida: DestinoDeSalidaEnEvento, evento: EventoParaRegla): Cuenta {
  if (salida.conceptoDeGastoId) return gastoDelConcepto(salida.conceptoDeGastoId, evento);
  throw new SalidaSinReglaDelModulo(salida.moduloDeOrigen ?? 'otro');
}

const esDeOtroModulo = (salida: DestinoDeSalidaEnEvento): boolean =>
  salida.destino === 'otro_modulo' || salida.clase === 'salida_a_produccion';

/** La merma normal (que no necesita acta) y el faltante sin soporte. */
function cuentaFijaDelAjuste({ causa, conSoporte, tipoDeInventario }: DestinoDeSalidaEnEvento): Cuenta | null {
  if (causa === 'merma_normal') return cuentaDeLaMerma(tipoDeInventario);
  return conSoporte ? null : cuentaDelFaltante(false);
}

/**
 * Lo que nunca cambia con la opción de la empresa: el retiro, la donación, el faltante sin soporte, la obra y el otro
 * módulo (ni son venta ni siempre se deducen).
 */
function cuentaFija(salida: DestinoDeSalidaEnEvento, opciones: OpcionesDelDestino): Cuenta | null {
  if (salida.destino === 'obra_de_activo_fijo') return { rol: 'construcciones_en_curso' };
  if (esDeOtroModulo(salida)) return cuentaDelOtroModulo(salida, opciones);
  if (salida.causa === 'retiro_del_dueno') return { rol: 'retiros_del_propietario' };
  if (salida.causa === 'donacion') return cuentaDeLaSalidaEspecial(salida.causa);
  return salida.clase === 'ajuste' ? cuentaFijaDelAjuste(salida) : null;
}

function cuentaPropia(salida: DestinoDeSalidaEnEvento, evento: EventoParaRegla): Cuenta {
  if (salida.clase === 'salida_especial') return cuentaDeLaSalidaEspecial(salida.causa);
  if (salida.clase === 'ajuste') return cuentaDelFaltante(salida.conSoporte);
  return cuentaDe(salida, evento);
}

/** La venta y lo devuelto al proveedor, con factura o antes de ella: no tienen destino ni concepto. */
const CLASES_SIN_SALIDA_PROPIA: readonly string[] = [
  'salida_por_venta',
  'devolucion_a_proveedor',
  'devolucion_por_facturar',
];

/**
 * La cuenta donde queda lo que cambia del costo de una salida ya registrada (§CT-INV-b.6), con su centro de costo. El
 * traslado no cambia de cuenta: sigue en el inventario de su tipo.
 */
export function cuentaDelDestino(salida: DestinoDeSalidaEnEvento, opciones: OpcionesDelDestino): Cuenta {
  const { evento, ajuste } = opciones;
  const tipo = salida.tipoDeInventario;
  if (salida.clase === 'salida_de_traslado') return { rol: 'inventario', llave: tipo };
  const fija = cuentaFija(salida, opciones);
  const { localidadId, departamentoId } = salida;
  if (fija) return { ...fija, localidadId, departamentoId };
  if (CLASES_SIN_SALIDA_PROPIA.includes(salida.clase) || ajuste === 'costo_de_ventas')
    return { rol: 'costo_de_ventas', llave: tipo };
  return { ...cuentaPropia(salida, evento), localidadId, departamentoId };
}
