import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Recibir lo comprado y sus costos adicionales: salvo ver la bandeja, todo sale del Libro de compras. */
export const permisosDeRecepciones: DefinicionPermiso[] = [
  { clave: 'inventarios.recepciones.ver', descripcion: 'Ver la bandeja «Por recibir» del libro de compras' },
  {
    clave: 'inventarios.recepciones.crear',
    requiereModulo: 'libro-de-compras',
    descripcion:
      'Recibir líneas del libro de compras y registrar devoluciones a proveedor y rebajas de costo, también del saldo inicial y de fletes',
  },
  {
    clave: 'inventarios.recepciones.anular',
    requiereModulo: 'libro-de-compras',
    descripcion: 'Anular recepciones, devoluciones a proveedor y rebajas de costo',
  },
  {
    clave: 'inventarios.recepciones.descartar',
    requiereModulo: 'libro-de-compras',
    descripcion:
      'Descartar líneas de la bandeja «Por recibir», o el resto que nunca llegó, y devolverlos a ella (descartar la línea entera quita o pone su marca de inventario en el libro)',
  },
  {
    clave: 'inventarios.costos-adicionales.crear',
    requiereModulo: 'libro-de-compras',
    descripcion: 'Registrar costos adicionales (flete, DAI) y repartirlos entre las recepciones elegidas',
  },
  {
    clave: 'inventarios.costos-adicionales.anular',
    requiereModulo: 'libro-de-compras',
    descripcion: 'Anular costos adicionales de las recepciones',
  },
];
