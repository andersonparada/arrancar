import { describe, expect, it } from 'vitest';
import { conEmbargosGenericos } from './rotulo-de-embargos.js';

const aviso = (codigo: string, detalle: string, expediente?: string) => ({
  codigo,
  detalle,
  ...(expediente && { expediente }),
});

describe('los avisos de embargos de quien no los ve', () => {
  it('el de cada orden sale una sola vez, sin descuento ni expediente; los ajenos no se juntan', () => {
    const { avisos } = conEmbargosGenericos({
      lineas: [],
      avisos: [
        aviso('embargo_activo_en_terminacion', 'a', '1-2026'),
        aviso('embargo_activo_en_terminacion', 'b', '2-2026'),
        aviso('sin_igss', 'x'),
        aviso('sin_igss', 'y'),
      ],
    });

    expect(avisos).toEqual([
      { codigo: 'embargo_activo_en_terminacion', detalle: null },
      aviso('sin_igss', 'x'),
      aviso('sin_igss', 'y'),
    ]);
  });
});
