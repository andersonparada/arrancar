import { describe, expect, it } from 'vitest';
import { enlacesDePartidas, puedeVerPartidas } from './enlaces-a-partidas';

const sesion = (modulo: boolean, permiso: boolean) => ({
  moduloActivo: () => modulo,
  puede: () => permiso,
});

describe('enlace de un documento a su partida', () => {
  it('se ofrece solo con el módulo activo y el permiso', () => {
    expect(puedeVerPartidas(sesion(true, true))).toBe(true);
    expect(puedeVerPartidas(sesion(false, true))).toBe(false);
    expect(puedeVerPartidas(sesion(true, false))).toBe(false);
  });

  it('lleva a la ficha de la partida', () => {
    const [enlace] = enlacesDePartidas([{ id: 'p1', numero: 72, anioDeNumero: 2026 }]);

    expect(enlace).toEqual({
      texto: 'Ver partida',
      destino: { name: 'contabilidad.partidas.ficha', params: { partidaId: 'p1' } },
    });
  });

  it('con varias, cada una dice su número', () => {
    const enlaces = enlacesDePartidas([
      { id: 'p1', numero: 72, anioDeNumero: 2026 },
      { id: 'p2', numero: null, anioDeNumero: null },
    ]);

    expect(enlaces.map(({ texto }) => texto)).toEqual(['Ver partida 72/2026', 'Ver partida en borrador']);
  });
});
