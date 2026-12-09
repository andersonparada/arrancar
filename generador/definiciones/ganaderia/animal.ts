import { definirRecurso, fecha, lista, referencia, siNo, texto, textoLargo } from '../../src/definicion/indice.js';

/**
 * Animal del hato (`docs/modulos/diseno-ganaderia.md` §5.7). El generador solo arma lo básico: la localidad, el
 * potrero, la madre y el padre, los historiales (categoría, ubicación, fierros, propiedad, cambios de identificación)
 * y las copias de la categoría y la propiedad se completan a mano. Genere su código con:
 *   npm run generar -- recurso ganaderia/animal
 */
export const recurso = definirRecurso({
  modulo: 'ganaderia',
  entidad: 'Animal',
  plural: 'Animales',
  textos: { singular: 'animal', plural: 'animales' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'completa',
  seccion: 'administracion',
  icono: 'Beef',
  baja: 'eliminar',
  mostrar: 'arete',
  campos: {
    arete: texto({ unico: true, largoMaximo: 20 }),
    diio: texto({ largoMaximo: 15 }),
    nombre: texto({ largoMaximo: 60 }),
    especie: lista({ bovino: 'Bovinos', bubalino: 'Búfalos' }, { requerido: true }),
    sexo: lista({ hembra: 'Hembra', macho: 'Macho' }, { requerido: true }),
    castrado: siNo(),
    raza: referencia('Raza'),
    detalleDeRaza: texto({ largoMaximo: 80 }),
    fechaDeNacimiento: fecha(),
    nacimientoEstimado: siNo(),
    padreExterno: texto({ largoMaximo: 120 }),
    fechaDeAlta: fecha({ requerido: true }),
    detalleDeOrigen: texto({ largoMaximo: 200 }),
    registroGenealogico: texto({ largoMaximo: 60 }),
    observaciones: textoLargo(),
  },
});
