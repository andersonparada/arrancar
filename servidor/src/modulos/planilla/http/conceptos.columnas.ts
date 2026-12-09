import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import { NATURALEZAS } from '../dominio/naturalezas.js';

const TIPOS = {
  ingreso: 'Ingreso',
  descuento: 'Descuento',
  aporte_patronal: 'Aporte patronal',
  provision: 'Provisión',
};

const FORMAS = {
  monto_fijo: 'Monto fijo',
  monto_mensual: 'Monto por mes',
  por_dia: 'Por día',
  por_hora: 'Por hora',
  por_unidad: 'Por unidad',
  porcentaje: 'Porcentaje',
  formula: 'Fórmula',
  sistema: 'La calcula el sistema',
};

const BASES = {
  seguridad_social: 'Base del IGSS',
  isr: 'Base del ISR',
  ordinario: 'Salario ordinario',
  devengado: 'Total devengado',
  conceptos: 'Suma de conceptos',
};

const NATURALEZAS_EN_EXCEL = Object.fromEntries(
  Object.entries(NATURALEZAS).map(([naturaleza, { nombre }]) => [naturaleza, nombre]),
);

/**
 * Las columnas del Excel de los conceptos: lo escrito del formulario y nada de las afectaciones, la clave de sistema ni
 * el ajuste, que salen de la naturaleza (S9). La base «suma de conceptos» se arma en pantalla.
 */
export const columnasDeConceptos = (): Columna[] => [
  { clave: 'codigo', titulo: 'Código', requerido: true, tipo: 'texto' },
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'nombreEnRecibo', titulo: 'Nombre en el recibo', requerido: false, tipo: 'texto' },
  { clave: 'tipo', titulo: 'Tipo', requerido: true, tipo: 'lista', opciones: TIPOS },
  { clave: 'naturaleza', titulo: 'Naturaleza', requerido: true, tipo: 'lista', opciones: NATURALEZAS_EN_EXCEL },
  { clave: 'formaDeCalculo', titulo: 'Forma de cálculo', requerido: true, tipo: 'lista', opciones: FORMAS },
  { clave: 'referenciaDeProductividad', titulo: 'Referencia de productividad', requerido: false, tipo: 'texto' },
  { clave: 'valor', titulo: 'Valor', requerido: false, tipo: 'decimal' },
  { clave: 'proporcional', titulo: 'Se prorratea por días', requerido: true, tipo: 'siNo' },
  { clave: 'baseDePorcentaje', titulo: 'Base del porcentaje', requerido: false, tipo: 'lista', opciones: BASES },
  { clave: 'unidad', titulo: 'Unidad', requerido: false, tipo: 'texto' },
  { clave: 'formulaTexto', titulo: 'Fórmula', requerido: false, tipo: 'texto' },
  { clave: 'ordenEnRecibo', titulo: 'Orden en el recibo', requerido: false, tipo: 'entero' },
  { clave: 'imprimir', titulo: 'Se imprime en el recibo', requerido: true, tipo: 'siNo' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
