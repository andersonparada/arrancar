import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Permisos de las compras, ventas y bajas de ganado (GAN-9). */
export const permisosDeSalidas: DefinicionPermiso[] = [
  { clave: 'ganaderia.compras.ver', descripcion: 'Ver compras de ganado, con sus precios y documentos' },
  {
    clave: 'ganaderia.compras.crear',
    descripcion: 'Registrar compras de ganado (dan de alta a los animales comprados)',
  },
  {
    clave: 'ganaderia.compras.editar',
    descripcion: 'Ligar o quitar líneas del Libro de compras y documentos de respaldo de una compra',
  },
  { clave: 'ganaderia.compras.anular', descripcion: 'Anular compras de ganado (elimina a los animales comprados)' },
  {
    clave: 'ganaderia.ventas.ver',
    descripcion: 'Ver ventas de ganado, con sus precios, y las que no tienen documento',
  },
  { clave: 'ganaderia.ventas.crear', descripcion: 'Registrar ventas de ganado (dan de baja a los animales)' },
  {
    clave: 'ganaderia.ventas.ligar',
    descripcion: 'Ligar o desligar el documento de una venta de ganado y sus documentos de respaldo',
  },
  { clave: 'ganaderia.ventas.anular', descripcion: 'Anular ventas de ganado (los animales vuelven al hato)' },
  { clave: 'ganaderia.bajas.ver', descripcion: 'Ver bajas de animales, su soporte y sus documentos de respaldo' },
  {
    clave: 'ganaderia.bajas.crear',
    descripcion:
      'Dar de baja animales (muerte, robo, extravío, consumo, donación, devolución) y agregar sus documentos',
  },
  { clave: 'ganaderia.bajas.anular', descripcion: 'Anular bajas de animales (el animal vuelve al hato)' },
];
