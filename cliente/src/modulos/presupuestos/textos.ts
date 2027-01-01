/** Nombres de las ventanas y del menú del módulo Presupuestos. */

export const NOMBRE_PRESUPUESTOS = 'Presupuestos';

export const VENTANAS_PRESUPUESTOS = {
  rubros: {
    titulo: 'Rubros',
    descripcion: 'En qué se gasta, se compra o se recibe dinero. Con ellos se arma el presupuesto.',
    nuevo: 'Nuevo rubro',
    editar: 'Editar rubro',
  },
  presupuestos: {
    titulo: 'Presupuestos',
    descripcion: 'Lo que espera gastar, comprar y recibir, mes por mes.',
    nuevo: 'Nuevo presupuesto',
    editar: 'Editar presupuesto',
  },
  comoVa: {
    titulo: 'Presupuestado y gastado',
    descripcion: 'Cuánto esperaba gastar y recibir, cuánto va y cuánto le queda.',
  },
  dinero: {
    titulo: 'Dinero por mes',
    descripcion: '¿Le alcanza el dinero y en qué mes le falta?',
  },
  // generador: ventanas
} as const;
