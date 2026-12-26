import { describe, expect, it } from 'vitest';
import { estadoDelIsr, textoDelAvisoDeDeclaracion, textosDeAvisosDeDeclaracion } from './textos-de-declaraciones';

describe('textos de los avisos de la declaración', () => {
  it('concuerda el singular y el plural', () => {
    expect(textoDelAvisoDeDeclaracion({ codigo: 'afiliacion_sin_numero', detalle: '1' })).toContain(
      '1 persona declarada no tiene',
    );
    expect(textoDelAvisoDeDeclaracion({ codigo: 'afiliacion_sin_numero', detalle: '3' })).toContain(
      '3 personas declaradas no tienen',
    );
    expect(textoDelAvisoDeDeclaracion({ codigo: 'planillas_sin_aprobar', detalle: '2' })).toContain('suman');
  });

  it('nombra el mes de los avisos de lo pendiente', () => {
    expect(textoDelAvisoDeDeclaracion({ codigo: 'declaracion_igss_pendiente', detalle: '2026-11-01' })).toContain(
      'noviembre de 2026',
    );
  });

  it('según el sentido de la diferencia del ISR no manda anular ni pagar el total', () => {
    const deMas = textoDelAvisoDeDeclaracion({ codigo: 'isr_pagado_de_mas', detalle: '2026-11-01' });
    const deMenos = textoDelAvisoDeDeclaracion({ codigo: 'isr_pagado_de_menos', detalle: '2026-11-01' });

    expect(deMas).toContain('Por noviembre de 2026 se pagó a la SAT más');
    expect(deMas).toContain('No anule este pago');
    expect(deMenos).toContain('solo la diferencia, no el total otra vez');
  });

  it('muestra tal cual la frase que manda el servidor', () => {
    const detalle = 'El mes 2026-12-01 todavía no termina.';
    expect(textoDelAvisoDeDeclaracion({ codigo: 'isr_pagado_antes_del_cierre', detalle })).toBe(detalle);
  });

  it('usa los textos de los pagos para los avisos de Bancos y no repite', () => {
    const aviso = { codigo: 'requiere_aprobacion_en_bancos', detalle: '2' };
    expect(textosDeAvisosDeDeclaracion([aviso, aviso])).toHaveLength(1);
    expect(textoDelAvisoDeDeclaracion(aviso)).toContain('2 aprobaciones');
  });

  it('sin conteo dice el aviso sin números', () => {
    for (const codigo of ['afiliacion_sin_numero', 'planillas_sin_aprobar']) {
      const texto = textoDelAvisoDeDeclaracion({ codigo, detalle: '' });
      expect(texto).toMatch(/^Hay /);
      expect(texto).not.toMatch(/\d/);
    }
  });
});

describe('estado del ISR del mes', () => {
  it('sin las cifras no dice «Sin retención» ni «Por pagar»', () => {
    const oculto = { retenido: null, pago: null, cifrasOcultas: true };
    expect(estadoDelIsr(oculto).texto).toBe('Sin pago registrado');
    expect(estadoDelIsr({ ...oculto, pago: {} as never }).texto).toBe('Pagado a la SAT');
  });

  it('con las cifras distingue sin retención de por pagar', () => {
    const visto = { pago: null, cifrasOcultas: false };
    expect(estadoDelIsr({ ...visto, retenido: '0.00' }).texto).toBe('Sin retención');
    expect(estadoDelIsr({ ...visto, retenido: '10.00' }).texto).toBe('Por pagar');
  });
});
