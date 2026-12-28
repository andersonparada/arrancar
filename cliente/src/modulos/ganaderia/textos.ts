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
  muertes: {
    titulo: 'Muertes del día',
    descripcion:
      'Elija el lote y anote cuántas murieron o se descartaron hoy. Si falta un animal o se lo robaron, no es muerte: avise a quien registra las bajas.',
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
      'Lo que toca hacer en el hato: palpar, secar, destetar, aretear, los próximos partos, los animales en retiro, las ventas sin documento y las bajas sin soporte.',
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
  compras: {
    titulo: 'Compras de ganado',
    descripcion:
      'El ganado que entra por compra: cada compra da de alta a sus animales y se liga a la factura del vendedor.',
    nueva: 'Nueva compra de ganado',
    ficha: 'Compra de ganado',
  },
  ventas: {
    titulo: 'Ventas de ganado',
    descripcion: 'El ganado que sale por venta, con su comprador y el documento que la respalda.',
    nueva: 'Nueva venta de ganado',
    ficha: 'Venta de ganado',
  },
  bajas: {
    titulo: 'Bajas',
    descripcion:
      'Los animales que salen del hato sin venderse: muerte, robo, extravío, consumo, donación o devolución.',
    nueva: 'Dar de baja un animal',
    ficha: 'Baja de animal',
  },
  conteos: {
    titulo: 'Conteo',
    descripcion:
      'Cuente las cabezas de una finca en una fecha y compárelas con lo que el sistema tenía ese día; lo que falta se da de baja desde aquí.',
    ficha: 'Conteo del hato',
  },
  mangaDeConteo: {
    titulo: 'Manga de conteo',
    descripcion: 'Escriba el arete de cada animal y pulse Intro: así también sabremos cuáles faltaron.',
  },
  cierre: {
    titulo: 'Cierre de Ganadería',
    descripcion: 'Proteja las existencias ya informadas: hasta la fecha de cierre no se registran ni corrigen.',
  },
  instalaciones: {
    titulo: 'Instalaciones',
    descripcion: 'Galpones, corrales y demás lugares de cada finca donde están los lotes. Son opcionales.',
    nuevo: 'Nueva instalación',
    editar: 'Editar instalación',
  },
  // generador: ventanas
} as const;
