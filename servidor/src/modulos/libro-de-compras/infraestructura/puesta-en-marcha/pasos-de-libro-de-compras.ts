import { sql } from 'drizzle-orm';
import type { DefinicionPasoDePuestaEnMarcha } from '../../../core/modulos-sistema/definicion-paso-de-puesta-en-marcha.js';
import { existe } from '../../../core/puesta-en-marcha/infraestructura/existe.js';
import { datosFiscalesDeEmpresa } from '../persistencia/datos-fiscales.tablas.js';

/**
 * Paso fiscal de la guía «Primeros pasos». No se calcula con la fecha de inicio (leerla por el mediador toma un
 * `for share`, que una transacción de solo lectura rechaza con `25006`): el historial de la empresa empieza siempre por
 * la vigencia base (`vigente_desde` nulo), que no se puede quitar y cubre cualquier fecha de inicio. Su existencia da el
 * mismo resultado en cualquier régimen. Se revisa en AY-6 si el contador pide otra lectura.
 */
export const pasosDeLibroDeCompras: readonly DefinicionPasoDePuestaEnMarcha[] = [
  {
    clave: 'libro-de-compras.datos-fiscales',
    permisos: ['empresas.ver', 'empresas.editar'],
    hecho: () =>
      existe(sql`select 1 from ${datosFiscalesDeEmpresa} where ${datosFiscalesDeEmpresa.vigenteDesde} is null`),
  },
];
