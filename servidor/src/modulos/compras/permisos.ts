import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

export const VER_PRECIOS = 'compras.ordenes.ver-precios';

/** Sin pantallas todavía: no se ofrecen a ningún rol hasta que existan. */
const orden = (accion: string, descripcion: string): DefinicionPermiso => ({
  clave: `compras.ordenes.${accion}`,
  descripcion,
  enPreparacion: true,
});

export const PERMISOS_DE_COMPRAS: DefinicionPermiso[] = [
  orden('ver', 'Ver órdenes de compra'),
  orden('ver-precios', 'Ver y escribir precios en las órdenes de compra'),
  orden('crear', 'Registrar órdenes de compra'),
  orden('editar', 'Corregir órdenes de compra'),
  orden('eliminar', 'Eliminar órdenes de compra en borrador'),
  orden('enviar', 'Enviar órdenes de compra'),
  orden('cerrar', 'Cerrar lo que ya no se espera de una orden de compra'),
  orden('anular', 'Anular órdenes de compra'),
];
