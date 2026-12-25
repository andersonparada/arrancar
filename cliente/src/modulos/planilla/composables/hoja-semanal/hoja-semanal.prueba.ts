import { describe, expect, it } from 'vitest';
import { diasDeLaSemana } from './hoja-semanal';

describe('la hoja semanal', () => {
  it('va de lunes a domingo, también si se pide un domingo o cruza el mes', () => {
    const semana = diasDeLaSemana('2026-03-01');

    expect([semana[0], semana.at(-1)]).toEqual([
      { fecha: '2026-02-23', titulo: 'lun 23' },
      { fecha: '2026-03-01', titulo: 'dom 1' },
    ]);
  });
});
