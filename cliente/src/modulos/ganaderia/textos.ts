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
  lotes: {
    titulo: 'Lotes',
    descripcion: 'Los lotes de la empresa; aquí se cargan y se bajan en Excel.',
    nuevo: 'Nuevo lote',
    editar: 'Corregir lote',
  },
  lotesDeOperacion: {
    titulo: 'Lotes y planes de levante',
    descripcion: 'Grupos de animales para manejarlos juntos; con metas de peso, son planes de levante.',
  },
  mover: {
    titulo: 'Mover',
    descripcion: 'Cambie animales o un lote de potrero o de finca.',
  },
  traslados: {
    titulo: 'Traslados',
    descripcion: 'Los movimientos de animales entre potreros y fincas, con su número.',
  },
  potreros: {
    titulo: 'Potreros',
    descripcion: 'Las parcelas de pastoreo: su carga de animales, su pasto, su agua y su capacidad.',
  },
  manga: {
    titulo: 'Manga',
    descripcion: 'Pese, sirva, palpe, aretee o destete animal por animal: escriba el arete y toque Siguiente.',
  },
  pendientes: {
    titulo: 'Pendientes',
    descripcion:
      'Lo que toca hacer en el hato: palpar, secar, destetar, aretear, los próximos partos y los animales en retiro.',
  },
  mangaDeSanidad: {
    titulo: 'Manga de sanidad',
    descripcion: 'Elija el producto una vez y aplíquelo animal por animal, o a todo el lote con un solo toque.',
  },
  enRetiro: {
    titulo: 'En retiro',
    descripcion: 'Animales cuya leche no se entrega y cuya carne no se vende ni se consume todavía.',
  },
  ordeno: {
    titulo: 'Ordeño del día',
    descripcion: 'Anote la leche del tanque, a dónde fue y a quién se entregó.',
  },
  suministros: {
    titulo: 'Alimento',
    descripcion: 'El alimento que se da a cada lote: sale de la bodega y queda anotado con su fecha.',
  },
  // generador: ventanas
} as const;
