import { describe, expect, it } from 'vitest';
import { gravedadDeAviso, textoDeAvisoDeRecibo } from './avisos-de-recibo';

describe('el aviso de datos incompletos en el recibo', () => {
  it('tiene texto propio, que dice qué falta', () => {
    expect(textoDeAvisoDeRecibo('datos_incompletos')).toBe(
      'Falta su DPI o su fecha de nacimiento. Complételo desde su ficha y vuelva a calcular.',
    );
    expect(gravedadDeAviso('datos_incompletos')).toBe('revisar');
  });
});
