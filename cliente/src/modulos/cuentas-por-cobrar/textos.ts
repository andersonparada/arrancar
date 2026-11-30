/** Nombres de las ventanas y del menú del módulo Ventas y cobros. */

export const NOMBRE_CUENTAS_POR_COBRAR = 'Ventas y cobros';

export const VENTANAS_CUENTAS_POR_COBRAR = {
  cajas: {
    titulo: 'Cajas',
    descripcion: 'Las cajas donde se cobra. Cada cajero ve solo las que se le asignaron.',
    nuevo: 'Nueva caja',
    editar: 'Editar caja',
  },
  turnos: {
    titulo: 'Turnos de caja',
    descripcion: 'Cada turno es el periodo en que una persona responde por el dinero de una caja.',
    abrir: 'Abrir turno',
  },
  // generador: ventanas
} as const;
