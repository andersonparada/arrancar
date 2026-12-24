import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

const CLASES = {
  embargo_alimentos: 'Embargo por alimentos',
  embargo_comun: 'Embargo común',
  anticipo: 'Anticipo de salario',
  prestamo_de_tercero: 'Préstamo de tercero',
  cuota_sindical: 'Cuota sindical',
  deuda_con_el_patrono: 'Deuda con el patrono',
  otro_voluntario: 'Otro descuento voluntario',
};
const FORMAS = {
  cuota: 'Cuota por planilla',
  porcentaje: 'Porcentaje de la base',
  monto_mensual: 'Tope por mes',
  vale_del_periodo: 'Vale del período (anticipo)',
};
const MEDIDAS = {
  no_alcanza: 'No alcanza la liquidación',
  porcentaje_de_la_orden: 'Porcentaje de la orden',
  hasta_el_limite: 'Hasta el límite de ley',
  monto_ordenado: 'Monto ordenado',
  lo_que_falta_del_mes: 'Solo lo que falte de la cuota del mes',
};
const SUBTIPOS = {
  prestamo: 'Préstamo',
  tienda_o_comisariato: 'Tienda o comisariato',
  danos: 'Daños',
};
const CONSTANCIAS = {
  documento_firmado: 'Documento firmado',
  documento_de_venta: 'Documento de venta',
  aceptacion_escrita: 'Aceptación escrita',
  sentencia: 'Sentencia',
  solicitud_del_sindicato: 'Solicitud del sindicato o la cooperativa',
  autorizacion_del_trabajador: 'Autorización del trabajador',
};
const ESTADOS = { vigente: 'Vigente', terminado: 'Terminado', anulado: 'Anulado' };

/** La ayuda de las columnas que dependen de la clase del descuento. */
export const NOTAS_DE_DESCUENTOS = [
  'Embargos: el juzgado, el expediente, la fecha en que la empresa recibió la orden y el beneficiario (quien recibe lo retenido) son obligatorios; los demás descuentos no los llevan.',
  'Cuota: el monto de cada planilla (o el tope del mes); Porcentaje: solo con la forma «Porcentaje de la base». Se escribe uno u otro.',
  'Embargos: «En la liquidación» es obligatoria y se lee de la orden del juzgado; el monto solo va con «Monto ordenado».',
  'Los descuentos voluntarios (préstamo, cuota sindical y otros) exigen marcar que consta la autorización escrita.',
  'Deuda con el patrono: el subtipo y su constancia son obligatorios. Préstamo: documento firmado (sin intereses); tienda o comisariato: documento de venta con su número; daños: aceptación escrita o sentencia con su número de expediente (CT art. 61).',
  'Cuota sindical o de cooperativa: constancia «Solicitud del sindicato o la cooperativa» o «Autorización del trabajador». Préstamo de tercero y otro voluntario: «Autorización del trabajador».',
  'Anticipos: el Excel solo carga saldos de anticipos ya entregados. «Monto total» es lo que falta cobrar y «Fecha de entrega» cuándo se entregó (si la empresa lleva contabilidad y ya la inició, antes de su inicio, y la suma debe cuadrar con las cuentas por cobrar a empleados de la apertura).',
  'La constancia lleva el número o la fecha del documento; el archivo escaneado se sube desde la ficha, no por Excel.',
  'Deuda por daños: se descuenta en las planillas mínimas de la empresa (cinco o más). «Consta la autorización escrita» solo si la persona pidió por escrito pagar en menos; aceptar el daño no es pedirlo.',
];

const columnasDelDescuento = (personas: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  {
    clave: 'trabajadorId',
    titulo: 'Persona',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'trabajadorNombre',
    tambienPorCodigo: true,
    opciones: personas,
  },
  { clave: 'clase', titulo: 'Clase', requerido: true, tipo: 'lista', opciones: CLASES },
  { clave: 'forma', titulo: 'Forma', requerido: true, tipo: 'lista', opciones: FORMAS },
  { clave: 'cuota', titulo: 'Cuota', requerido: false, tipo: 'decimal' },
  { clave: 'porcentaje', titulo: 'Porcentaje', requerido: false, tipo: 'decimal' },
  { clave: 'montoTotal', titulo: 'Monto total', requerido: false, tipo: 'decimal' },
  { clave: 'fechaDeInicio', titulo: 'Empieza el', requerido: true, tipo: 'fecha' },
];

const columnasDeLaOrden = (terceros: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  { clave: 'juzgado', titulo: 'Juzgado', requerido: false, tipo: 'texto' },
  { clave: 'expediente', titulo: 'Expediente', requerido: false, tipo: 'texto' },
  {
    clave: 'beneficiarioTerceroId',
    titulo: 'Beneficiario',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'beneficiarioNombre',
    opciones: terceros,
  },
  { clave: 'fechaDeNotificacion', titulo: 'Fecha en que la empresa recibió la orden', requerido: false, tipo: 'fecha' },
  { clave: 'alcanzaAguinaldoYBono14', titulo: 'Alcanza aguinaldo y Bono 14', requerido: false, tipo: 'siNo' },
  { clave: 'incluyeBonificacion', titulo: 'Incluye la bonificación', requerido: false, tipo: 'siNo' },
  { clave: 'alimentosAtrasadosDesde', titulo: 'Alimentos atrasados desde', requerido: false, tipo: 'fecha' },
  { clave: 'autorizacionEscrita', titulo: 'Consta la autorización escrita', requerido: false, tipo: 'siNo' },
  { clave: 'enLaLiquidacion', titulo: 'En la liquidación', requerido: false, tipo: 'lista', opciones: MEDIDAS },
  { clave: 'montoEnLaLiquidacion', titulo: 'Monto en la liquidación', requerido: false, tipo: 'decimal' },
  { clave: 'alcanzaIndemnizacion', titulo: 'Alcanza la indemnización', requerido: false, tipo: 'siNo' },
];

const columnasDeLaConstancia: Columna[] = [
  { clave: 'subtipoDeDeuda', titulo: 'Subtipo de deuda', requerido: false, tipo: 'lista', opciones: SUBTIPOS },
  { clave: 'constanciaTipo', titulo: 'Tipo de constancia', requerido: false, tipo: 'lista', opciones: CONSTANCIAS },
  { clave: 'constanciaNumero', titulo: 'Número de constancia', requerido: false, tipo: 'texto' },
  { clave: 'constanciaFecha', titulo: 'Fecha de constancia', requerido: false, tipo: 'fecha' },
  { clave: 'fechaDeEntregaAnterior', titulo: 'Fecha de entrega', requerido: false, tipo: 'fecha' },
  { clave: 'valeDeEntregaAnterior', titulo: 'Número o fecha del vale', requerido: false, tipo: 'texto' },
];

/** Las columnas del Excel de los descuentos: los mismos datos del formulario, con la persona por su nombre o código. */
export const columnasDeDescuentos = (opciones: {
  personas: () => Promise<OpcionDeReferencia[]>;
  terceros: () => Promise<OpcionDeReferencia[]>;
}): Columna[] => [
  ...columnasDelDescuento(opciones.personas),
  ...columnasDeLaOrden(opciones.terceros),
  ...columnasDeLaConstancia,
];

/** Lo que solo se escribe al exportar: cuánto se ha descontado, lo que falta y cómo va. */
export const columnasDeDescuentosSoloAlExportar: Columna[] = [
  { clave: 'descontado', titulo: 'Descontado', requerido: false, tipo: 'decimal' },
  { clave: 'saldo', titulo: 'Saldo', requerido: false, tipo: 'decimal' },
  { clave: 'estado', titulo: 'Estado', requerido: false, tipo: 'lista', opciones: ESTADOS },
];
