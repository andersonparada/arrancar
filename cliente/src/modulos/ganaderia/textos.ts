/** Nombres de las ventanas y del menú del módulo Ganadería. */

export const NOMBRE_GANADERIA = 'Ganadería';

export const VENTANAS_GANADERIA = {
  fierros: {
    titulo: 'Fierros',
    descripcion: 'Los fierros de la empresa.',
    nuevo: 'Nuevo fierro',
    editar: 'Editar fierro',
  },
  razas: {
    titulo: 'Razas',
    descripcion: 'Las razas de la empresa.',
    nuevo: 'Nueva raza',
    editar: 'Editar raza',
  },
  productosSanitarios: {
    titulo: 'Productos sanitarios',
    descripcion: 'Los productos sanitarios de la empresa.',
    nuevo: 'Nuevo producto sanitario',
    editar: 'Editar producto sanitario',
  },
  establecimientos: {
    titulo: 'Establecimientos',
    descripcion: 'Los establecimientos de la empresa.',
    nuevo: 'Nuevo establecimiento',
    editar: 'Editar establecimiento',
  },
  hato: {
    titulo: 'Hato',
    descripcion: 'Los animales de la empresa: busque por arete, DIIO o nombre.',
  },
  animales: {
    titulo: 'Animales',
    descripcion: 'Los animales de la empresa; aquí se carga el inventario inicial desde Excel.',
    nuevo: 'Nuevo animal',
    editar: 'Corregir animal',
    ficha: 'Ficha del animal',
  },
  // generador: ventanas
} as const;
