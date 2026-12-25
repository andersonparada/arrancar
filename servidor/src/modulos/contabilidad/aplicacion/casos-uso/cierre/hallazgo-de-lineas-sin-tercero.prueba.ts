import { describe, expect, it } from 'vitest';
import { hallazgoDeLineasSinTercero } from './hallazgo-de-lineas-sin-tercero.js';

describe('las líneas sin tercero en la revisión del cierre (CT-TER-B)', () => {
  it('avisa por cuenta, con cuántas son y su Debe y Haber, sin pedir motivo', () => {
    const [hallazgo] = hallazgoDeLineasSinTercero([
      { codigo: '2.1', nombre: 'Anticipos de clientes', lineas: 2, debeCentavos: 0, haberCentavos: 150_000 },
    ]);

    expect(hallazgo).toMatchObject({ codigo: 'lineas_sin_tercero', nivel: 'aviso' });
    expect(hallazgo!.mensaje).toContain('2.1 Anticipos de clientes');
    expect(hallazgo!.mensaje).toContain('2 líneas');
    expect(hallazgo!.mensaje).toContain('1,500.00');
  });

  it('sin líneas no dice nada', () => expect(hallazgoDeLineasSinTercero([])).toEqual([]));
});
