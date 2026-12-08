import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { FormaDeVentaDto } from '../aplicacion/dto/forma-de-venta.dto.js';

/** Las columnas del Excel de las formas de venta: solo se exportan, no se importan (§15.3). */
export const columnasDeFormas: Columna[] = [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'clase', titulo: 'Clase', requerido: true, tipo: 'texto' },
  { clave: 'tituloDelComprobante', titulo: 'Título del comprobante', requerido: true, tipo: 'texto' },
  { clave: 'plantilla', titulo: 'Plantilla', requerido: true, tipo: 'texto' },
  { clave: 'prefijo', titulo: 'Prefijo de la numeración general', requerido: false, tipo: 'texto' },
  { clave: 'admiteCredito', titulo: 'Admite crédito', requerido: true, tipo: 'siNo' },
  { clave: 'aplicaATodasLasCajas', titulo: 'En todas las cajas', requerido: true, tipo: 'siNo' },
  { clave: 'aplicaATodosLosUsuarios', titulo: 'Para todos los usuarios', requerido: true, tipo: 'siNo' },
  { clave: 'cantidadDeCajas', titulo: 'Cajas elegidas', requerido: true, tipo: 'entero' },
  { clave: 'cantidadDeUsuarios', titulo: 'Usuarios elegidos', requerido: true, tipo: 'entero' },
  { clave: 'activa', titulo: 'Activa', requerido: true, tipo: 'siNo' },
];

export type FilaExportadaDeForma = Record<(typeof columnasDeFormas)[number]['clave'], string | number | boolean | null>;

/** Una forma como fila del Excel. */
export const aFilaExportadaDeForma = (forma: FormaDeVentaDto): FilaExportadaDeForma => ({
  nombre: forma.nombre,
  clase: 'Control',
  tituloDelComprobante: forma.tituloDelComprobante,
  plantilla: forma.plantilla,
  prefijo: forma.prefijo,
  admiteCredito: forma.admiteCredito,
  aplicaATodasLasCajas: forma.aplicaATodasLasCajas,
  aplicaATodosLosUsuarios: forma.aplicaATodosLosUsuarios,
  cantidadDeCajas: forma.cajas.length,
  cantidadDeUsuarios: forma.usuarios.length,
  activa: forma.activa,
});
