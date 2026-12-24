import { describe, expect, it } from 'vitest';
import ficha from './FichaDePlanilla.vue?raw';

/** La ficha enlaza con lo que asentó; el componente decide si hay permiso, módulo y partida. */
describe('la partida desde la ficha de la planilla', () => {
  it('ofrece «Ver partida» con el origen de las planillas y la vuelve a buscar al cambiar de estado', () => {
    expect(ficha).toMatch(/<EnlaceAPartida :key="planilla\.estado" origen="planilla\.planillas"/);
  });
});
