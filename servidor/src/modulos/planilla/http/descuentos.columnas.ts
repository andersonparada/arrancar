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
const FORMAS = { cuota: 'Cuota por planilla', porcentaje: 'Porcentaje de la base', monto_mensual: 'Tope por mes' };
const MEDIDAS = {
  no_alcanza: 'No alcanza la liquidación',
  porcentaje_de_la_orden: 'Porcentaje de la orden',
  hasta_el_limite: 'Hasta el límite de ley',
  monto_ordenado: 'Monto ordenado',
};
const ESTADOS = { vigente: 'Vigente', terminado: 'Terminado', anulado: 'Anulado' };

/** La ayuda de las columnas que dependen de la clase del descuento. */
export const NOTAS_DE_DESCUENTOS = [
  'Embargos: el juzgado, el expediente y la fecha de notificación son obligatorios; los demás descuentos no los llevan.',
  'Cuota: el monto de cada planilla (o el tope del mes); Porcentaje: solo con la forma «Porcentaje de la base». Se escribe uno u otro.',
  'Embargos: «En la liquidación» es obligatoria y se lee de la orden del juzgado; el monto solo va con «Monto ordenado».',
  'Los descuentos voluntarios (préstamo, cuota sindical y otros) exigen marcar que consta la autorización escrita.',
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

const columnasDeLaOrden: Columna[] = [
  { clave: 'juzgado', titulo: 'Juzgado', requerido: false, tipo: 'texto' },
  { clave: 'expediente', titulo: 'Expediente', requerido: false, tipo: 'texto' },
  { clave: 'fechaDeNotificacion', titulo: 'Fecha de notificación', requerido: false, tipo: 'fecha' },
  { clave: 'alcanzaAguinaldoYBono14', titulo: 'Alcanza aguinaldo y Bono 14', requerido: false, tipo: 'siNo' },
  { clave: 'incluyeBonificacion', titulo: 'Incluye la bonificación', requerido: false, tipo: 'siNo' },
  { clave: 'alimentosAtrasadosDesde', titulo: 'Alimentos atrasados desde', requerido: false, tipo: 'fecha' },
  { clave: 'autorizacionEscrita', titulo: 'Consta la autorización escrita', requerido: false, tipo: 'siNo' },
  { clave: 'enLaLiquidacion', titulo: 'En la liquidación', requerido: false, tipo: 'lista', opciones: MEDIDAS },
  { clave: 'montoEnLaLiquidacion', titulo: 'Monto en la liquidación', requerido: false, tipo: 'decimal' },
  { clave: 'alcanzaIndemnizacion', titulo: 'Alcanza la indemnización', requerido: false, tipo: 'siNo' },
];

/** Las columnas del Excel de los descuentos: los mismos datos del formulario, con la persona por su nombre o código. */
export const columnasDeDescuentos = (personas: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  ...columnasDelDescuento(personas),
  ...columnasDeLaOrden,
];

/** Lo que solo se escribe al exportar: cuánto se ha descontado, lo que falta y cómo va. */
export const columnasDeDescuentosSoloAlExportar: Columna[] = [
  { clave: 'descontado', titulo: 'Descontado', requerido: false, tipo: 'decimal' },
  { clave: 'saldo', titulo: 'Saldo', requerido: false, tipo: 'decimal' },
  { clave: 'estado', titulo: 'Estado', requerido: false, tipo: 'lista', opciones: ESTADOS },
];
