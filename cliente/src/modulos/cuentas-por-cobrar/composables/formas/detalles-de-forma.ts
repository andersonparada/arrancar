import { formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { FormaDeVenta } from '../../servicios/formas.api';
import { OPCIONES_DE_PLANTILLA } from './edicion-de-forma';

const cuantos = (elegidos: number, [singular, plural]: [string, string]): string => {
  if (elegidos === 0) return 'Ninguna';
  return `${elegidos} ${elegidos === 1 ? singular : plural}`;
};

/** Lo que muestra la tarjeta de la forma además del nombre, ya con formato. */
export const detallesDeForma = (forma: FormaDeVenta): DetalleDeRegistro[] => [
  { etiqueta: 'Comprobante', valor: forma.tituloDelComprobante },
  { etiqueta: 'Papel', valor: OPCIONES_DE_PLANTILLA[forma.plantilla] },
  { etiqueta: 'Numeración', valor: formatearTexto(forma.prefijo) },
  { etiqueta: 'Crédito', valor: formatearSiNo(forma.admiteCredito) },
  { etiqueta: 'Cajas', valor: forma.aplicaATodasLasCajas ? 'Todas' : cuantos(forma.cajas.length, ['caja', 'cajas']) },
  {
    etiqueta: 'Usuarios',
    valor: forma.aplicaATodosLosUsuarios ? 'Todos' : cuantos(forma.usuarios.length, ['usuario', 'usuarios']),
  },
];
