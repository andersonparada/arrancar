import {
  formatearCantidad,
  formatearCantidadDeInventario,
  formatearFecha,
  formatearMes,
  formatearMonto,
} from '@/modulos/core/utilidades/formato';
import type { CeldaDeReporte, ColumnaDeReporte } from '../../servicios/reportes.api';
import { OPCIONES_DE_CLASE_DE_CICLO, OPCIONES_DE_ESTADO_DE_CICLO } from '../ciclos/edicion-de-ciclo';
import { CAUSAS_DE_PERDIDA, SOPORTES_DE_PERDIDA } from '../perdidas/opciones-de-perdida';

/** Las clases de documento de Inventarios que salen en «Salidas de cosecha sin documento». */
const CLASES_DE_SALIDA: Record<string, string> = {
  salida_por_consumo: 'Salida',
  salida_especial: 'Salida especial',
  ajuste: 'Ajuste',
  devolucion_a_proveedor: 'Devolución a proveedor',
  rebaja_de_costo: 'Rebaja de costo',
  costo_adicional: 'Costo adicional',
  devolucion_de_obra: 'Devolución de obra',
  recepcion_de_compra: 'Recepción de compra',
  entrada_manual: 'Entrada',
};

/** El destino o la causa de una salida, y el motivo de una venta de control. */
const MOTIVOS: Record<string, string> = {
  gasto: 'Gasto (consumo)',
  consumo_interno: 'Consumo interno',
  obra_de_activo_fijo: 'Obra o uso propio',
  mantenimiento_de_activo_fijo: 'Mantenimiento de un activo fijo',
  retiro_del_dueno: 'Retiro del dueño',
  donacion: 'Donación entregada',
  muestra: 'Muestra',
  contingencia: 'Contingencia',
  pendiente_de_fel: 'Pendiente de FEL',
  otro: 'Otro motivo',
};

const PAPELES: Record<string, string> = {
  principal: 'Principal',
  coproducto: 'Coproducto',
  subproducto: 'Subproducto',
};

/** Las columnas cuyo valor es un código del sistema, con sus nombres. */
const DICCIONARIOS: Record<string, Record<string, string>> = {
  clase: { ...OPCIONES_DE_CLASE_DE_CICLO, ...CLASES_DE_SALIDA },
  estado: OPCIONES_DE_ESTADO_DE_CICLO,
  causa: { ...CAUSAS_DE_PERDIDA, otra: 'Otra' },
  soporte: { ...SOPORTES_DE_PERDIDA, ninguno: 'Ninguno' },
  motivo: MOTIVOS,
  papel: PAPELES,
};

/** El nombre de un código; puede traer varios separados por coma. Lo que no es código sale como llegó. */
function nombreDe(clave: string, valor: string): string {
  const diccionario = DICCIONARIOS[clave];
  if (!diccionario) return valor;
  return valor
    .split(', ')
    .map((codigo) => diccionario[codigo] ?? codigo)
    .join(', ');
}

/** Lo que se escribe en una celda sin dato (una cifra que no se calcula queda así, nunca en cero). */
export const CELDA_VACIA = '—';

const FORMATOS: Partial<Record<ColumnaDeReporte['tipo'], (valor: string) => string>> = {
  dinero: (valor) => formatearMonto(valor),
  // El servidor manda 4 decimales: redondear a los de la empresa escondería una diferencia de 0.004.
  cantidad: (valor) => formatearCantidadDeInventario(valor),
  entero: (valor) => formatearCantidad(valor, undefined, 0),
  fecha: (valor) => formatearFecha(valor),
};

/** El texto de una celda según el tipo de su columna; la columna `mes` se lee como «agosto 2026». */
export function textoDeCelda(
  columna: Pick<ColumnaDeReporte, 'clave' | 'tipo'>,
  celda: CeldaDeReporte | undefined,
): string {
  if (celda === null || celda === undefined || celda === '') return CELDA_VACIA;
  const valor = String(celda);
  if (columna.clave === 'mes') return formatearMes(valor);
  return FORMATOS[columna.tipo]?.(valor) ?? nombreDe(columna.clave, valor);
}
