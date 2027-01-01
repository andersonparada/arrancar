import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

export const VER_PRECIOS = 'compras.ordenes.ver-precios';

const orden = (accion: string, descripcion: string): DefinicionPermiso => ({
  clave: `compras.ordenes.${accion}`,
  descripcion,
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
  { clave: 'compras.recepciones.ver', descripcion: 'Ver los recibos de lo que llegó de las órdenes' },
  { clave: 'compras.recepciones.crear', descripcion: 'Anotar lo que llegó de una orden y dar la conformidad' },
  { clave: 'compras.recepciones.anular', descripcion: 'Anular recibos de órdenes de compra' },
  { clave: 'compras.facturas.ver', descripcion: 'Ver las facturas ligadas a las órdenes y su cotejo' },
  {
    clave: 'compras.facturas.ligar',
    descripcion: 'Ligar facturas y notas a las órdenes y desligarlas (además pide ver precios)',
  },
  {
    clave: 'compras.facturas.aceptar-diferencias',
    descripcion: 'Aceptar con motivo las diferencias entre lo pedido, lo recibido y lo facturado',
  },
  {
    clave: 'compras.reportes.ver',
    descripcion: 'Ver los reportes de órdenes de compra (los montos piden además ver precios)',
  },
  { clave: 'compras.reportes.exportar', descripcion: 'Llevar los reportes de órdenes de compra a Excel' },
];
