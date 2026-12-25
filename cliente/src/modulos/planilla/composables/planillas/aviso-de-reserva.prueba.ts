import { describe, expect, it } from 'vitest';
import { soloElDeLaReserva } from './aviso-de-reserva';

describe('el aviso de la reserva junto a las planillas', () => {
  it('deja solo el de la reserva', () => {
    const reserva = { codigo: 'reserva_de_indemnizacion_sin_decidir', mensaje: 'Decida con su contador.' };

    expect(soloElDeLaReserva([{ codigo: 'empresa_no_inscrita_en_igss', mensaje: 'x' }, reserva])).toEqual([reserva]);
  });
});
