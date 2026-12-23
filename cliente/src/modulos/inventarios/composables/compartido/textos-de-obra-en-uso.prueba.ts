import { describe, expect, it } from 'vitest';
import { ayudasDeObraEnUso } from './textos-de-obra-en-uso';

describe('la ayuda de la obra en uso', () => {
  it('en un costo manda al puente solo con Contabilidad, y siempre a no crear otro activo', () => {
    const conPartida = ayudasDeObraEnUso('costo', true).join(' ');
    const sinPartida = ayudasDeObraEnUso('costo', false).join(' ');

    expect(conPartida).toContain('«Puente de compras de activos», no a la cuenta del activo');
    expect(sinPartida).not.toContain('partida');
    for (const texto of [conPartida, sinPartida]) expect(texto).toContain('sin crear otro');
  });

  it('en una rebaja no manda a registrarla como costo, y sin Contabilidad no habla de partidas', () => {
    const conPartida = ayudasDeObraEnUso('rebaja', true);
    const sinPartida = ayudasDeObraEnUso('rebaja', false);

    expect(conPartida).toHaveLength(3);
    expect(sinPartida).toHaveLength(2);
    for (const textos of [conPartida, sinPartida]) expect(textos.join(' ')).toContain('ahí se sumaría');
    expect(sinPartida.join(' ')).not.toContain('partida');
  });
});
