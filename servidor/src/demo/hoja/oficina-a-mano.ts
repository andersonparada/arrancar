/** Lo que conviene tener a mano en la oficina contable. Puro. */
import { AUXILIAR, EMPRESA_A, EMPRESA_B, EMPRESA_C } from '../oficina/datos.js';
import { fechaCorta, quetzales } from './formato.js';
import { conLetra, type CifrasDeLaOficina } from './oficina-minutos.js';
import { menu } from './pantallas.js';

export function aManoDeLaOficina({ a, revision: { firmantes }, dia }: CifrasDeLaOficina): string[] {
  return [
    `\`${AUXILIAR}\` solo entra a las empresas que se le dieron.`,
    `Banco de ${conLetra(EMPRESA_A)} al ${fechaCorta(dia)} (${menu('saldosPorCuenta')}): ${quetzales(a.banco)}.`,
    `Firmas del balance: ${firmantes.representante} y ${firmantes.contador}.`,
    'Si preguntan por la impresión de libros: “El programa le recuerda lo que falta”.',
    'No diga que los impuestos se asientan solos, que el sistema presenta declaraciones ni que toda venta se contabiliza sola: faltan la de efectivo, la de tarjeta, la de dólares, la factura especial y las retenciones que hace el cliente.',
    `En ${conLetra(EMPRESA_B)} y ${conLetra(EMPRESA_C)} no se abre la planilla ni los formularios que no aplican: los módulos se activan por cuenta.`,
  ];
}
