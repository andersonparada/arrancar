import { describe, expect, it } from 'vitest';
import { pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { tiraDeLaSemana } from './semana-del-dia';

describe('la tira de la semana', () => {
  it('dice cuál está completo, cuál a medias y cuál sin anotar', () => {
    const pantalla = {
      ...pantallaDePrueba(),
      semana: [
        { fecha: '2027-01-10', diaId: 'domingo' },
        { fecha: '2027-01-11', diaId: 'lunes' },
        { fecha: '2027-01-12', diaId: null },
      ],
    };

    const tira = tiraDeLaSemana(pantalla, new Set(['lunes']));

    expect(tira.map((d) => d.etiqueta)).toEqual([
      'Domingo 10, completo',
      'Lunes 11, con pendientes',
      'Martes 12, sin anotar',
    ]);
    expect(tira.map((d) => d.actual)).toEqual([false, false, true]);
  });
});
