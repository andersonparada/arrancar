import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { textoDeAvisoDeRecibo } from './avisos-de-recibo';

describe('avisos de los complementos al salario', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('el ya pagado dice el día y, con permiso de montos, la cifra', () => {
    const texto = textoDeAvisoDeRecibo('complemento_ya_pagado', { detalle: '2026-03-02', monto: '39.21' });

    expect(texto).toContain('02/03/2026');
    expect(texto).toContain('39.21');
    expect(textoDeAvisoDeRecibo('complemento_ya_pagado', { detalle: '2026-03-02' })).toContain('un complemento');
  });

  it('sin mínimo cargado dice qué día no se completó', () => {
    const texto = textoDeAvisoDeRecibo('sin_minimo_para_la_fecha', { detalle: '2027-01-02' });

    expect(texto).toContain('02/01/2027');
  });

  it('lo que quedó sin pagar dice el día y la cifra solo a quien ve montos', () => {
    const conCifra = textoDeAvisoDeRecibo('complemento_no_pagado', { detalle: '2026-03-02', monto: '39.21' });
    const sinCifra = textoDeAvisoDeRecibo('jornal_no_completado', { detalle: '2026-03-02' });

    expect(conCifra).toContain('salario mínimo: faltan');
    expect(conCifra).toContain('39.21');
    expect(sinCifra).toContain('jornal pactado.');
  });
});
