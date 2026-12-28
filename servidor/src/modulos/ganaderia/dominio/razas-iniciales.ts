import type { Especie } from './especies.js';

/** Las razas con que arranca cada empresa, por especie; solo son un punto de partida, la empresa las cambia. */
export const RAZAS_INICIALES: Readonly<Partial<Record<Especie, readonly string[]>>> = {
  bovino: [
    'Brahman',
    'Nelore',
    'Gyr',
    'Guzerat',
    'Holstein',
    'Jersey',
    'Pardo Suizo',
    'Simmental',
    'Angus',
    'Brangus',
    'Criollo',
    'Cruzado',
  ],
  bubalino: ['Murrah', 'Mediterráneo', 'Cruzado'],
  // Lista de práctica, por cotejar con quien críe cerdos. Las aves no llevan raza: su lote dice la línea genética.
  porcino: ['Criollo', 'Yorkshire', 'Landrace', 'Duroc', 'Hampshire', 'Pietrain', 'Cruzado'],
  ovino: ['Criolla', 'Pelibuey', 'Black Belly', 'Dorper', 'Katahdin', 'Hampshire', 'Corriedale', 'Cruzada'],
  caprino: ['Criolla', 'Nubia', 'Saanen', 'Alpina', 'Toggenburg', 'Boer', 'Cruzada'],
  equino: ['Criollo', 'Cuarto de Milla', 'Pura Raza Española', 'Iberoamericano', 'Peruano de Paso', 'Árabe', 'Cruzado'],
  asnal: ['Criollo', 'Cruzado'],
};
