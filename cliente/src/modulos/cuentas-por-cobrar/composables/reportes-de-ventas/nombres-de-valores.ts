import { ETIQUETA_DE_CONFIRMACION, ETIQUETA_DE_ORIGEN, ETIQUETA_DEL_MOVIMIENTO } from '../../textos';
import { NOMBRES_DE_FORMA, NOMBRES_DE_MEDIO } from '../../textos-de-cobros';

/** El servidor manda algunas columnas con la clave interna; aquí se dicen en palabras. */

const CLASES: Record<string, string> = {
  formal: 'Formal',
  control: 'Control',
  ajuste: 'Ajuste',
  salida_especial: 'Salida especial',
};

export const NOMBRES_DE_ACCION: Record<string, string> = {
  aceptar_devolucion: 'Aceptó una devolución',
  aceptar_turno: 'Aceptó un turno',
  ajustar: 'Ajustó',
  anular: 'Anuló',
  anular_arqueo: 'Anuló un arqueo',
  anular_cobro_directo: 'Anuló un cobro directo',
  anular_recibo: 'Anuló un recibo',
  anular_venta: 'Anuló una venta',
  cerrar_sin_factura: 'Cerró una venta sin factura',
  apagar_funcion: 'Apagó una función',
  asignar: 'Asignó accesos',
  autorizar: 'Autorizó',
  autorizar_fallida: 'Intento de autorizar fallido',
  cerrar: 'Cerró',
  cobro_directo_sobre_tope: 'Cobro directo sobre el tope',
  configurar: 'Configuró',
  corregir: 'Corrigió',
  crear: 'Creó',
  descuento: 'Dio un descuento',
  devolver_saldo_directo: 'Devolvió un saldo',
  eliminar: 'Eliminó',
  exceder_limite: 'Pasó el límite de crédito',
  inactivar: 'Inactivó',
  limite_superado: 'Superó un límite',
  quitar: 'Quitó accesos',
  reabrir: 'Reabrió',
  reactivar: 'Reactivó',
  retiro: 'Retiro',
  retrofechar_a_anio_cerrado: 'Registró con fecha de un año cerrado',
  vender_lote_vencido: 'Vendió un lote vencido',
};

export const NOMBRES_DE_REGISTRO: Record<string, string> = {
  'accesos-a-cajas': 'Accesos a cajas',
  ajustes: 'Ajustes',
  'aplicaciones-de-abonos': 'Aplicaciones de abonos',
  autorizaciones: 'Autorizaciones',
  cajas: 'Cajas',
  'conceptos-de-caja': 'Conceptos de caja',
  'condiciones-de-credito': 'Condiciones de crédito',
  'consultas-de-clientes': 'Consultas de clientes',
  controles: 'Controles',
  documentos: 'Documentos por cobrar',
  formas: 'Formas de venta',
  funciones: 'Funciones',
  'inventarios-periodicos': 'Conteos periódicos',
  'medios-de-pago': 'Medios de pago',
  numeraciones: 'Numeraciones',
  productos: 'Productos',
  ventas: 'Ventas',
};

const POR_COLUMNA: Record<string, Record<string, string>> = {
  accion: NOMBRES_DE_ACCION,
  clase: CLASES,
  confirmacion: ETIQUETA_DE_CONFIRMACION,
  destino: {
    volvio: 'Volvió',
    error_de_registro: 'No salió: error de registro',
    merma: 'Merma',
    salida_especial: 'Salida especial',
  },
  estado: { vigente: 'Vigente', anulado: 'Anulado' },
  forma: NOMBRES_DE_FORMA,
  medio: NOMBRES_DE_MEDIO,
  origen: ETIQUETA_DE_ORIGEN,
  recurso: NOMBRES_DE_REGISTRO,
  tipo: ETIQUETA_DEL_MOVIMIENTO,
};

/** El nombre del valor de una columna; lo que no se conoce (o ya es un nombre) queda como vino. */
export function nombreDelValor(seccion: string, columna: string, valor: string): string {
  const nombres = seccion === 'por-clase' && columna === 'grupo' ? CLASES : POR_COLUMNA[columna];
  return nombres && Object.hasOwn(nombres, valor) ? nombres[valor]! : valor;
}
