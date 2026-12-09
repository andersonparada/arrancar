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
};
