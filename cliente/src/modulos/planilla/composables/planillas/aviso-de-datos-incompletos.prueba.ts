import { describe, expect, it } from 'vitest';
import { gravedadDeAviso, textoDeAvisoDeRecibo } from './avisos-de-recibo';

describe('el aviso de datos incompletos en el recibo', () => {
  it('tiene texto propio, que dice qué falta', () => {
    expect(textoDeAvisoDeRecibo('datos_incompletos')).toBe(
      'Falta su DPI o su fecha de nacimiento. Complételo desde su ficha; si la planilla sigue en borrador o calculada, vuelva a calcular.',
    );
    expect(gravedadDeAviso('datos_incompletos')).toBe('revisar');
  });

  it('con el dato del cálculo nombra solo lo que falta', () => {
    const texto = (detalle: string) => textoDeAvisoDeRecibo('datos_incompletos', { detalle });

    expect(texto('dpi')).toBe('Falta su DPI. Complételo desde su ficha y vuelva a calcular.');
    expect(texto('nacimiento')).toBe('Falta su fecha de nacimiento. Complételo desde su ficha y vuelva a calcular.');
    expect(texto('dpi_nacimiento')).toBe(
      'Faltan su DPI y su fecha de nacimiento. Complételos desde su ficha y vuelva a calcular.',
    );
  });
});
