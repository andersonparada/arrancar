import { describe, expect, it } from 'vitest';
import { textoDelAvisoDeDeclaracion, textosDeAvisosDeDeclaracion } from './textos-de-declaraciones';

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

  it('muestra tal cual la frase que manda el servidor', () => {
    const detalle = 'El mes 2026-12-01 todavía no termina.';
    expect(textoDelAvisoDeDeclaracion({ codigo: 'isr_pagado_antes_del_cierre', detalle })).toBe(detalle);
  });

  it('usa los textos de los pagos para los avisos de Bancos y no repite', () => {
    const aviso = { codigo: 'requiere_aprobacion_en_bancos', detalle: '2' };
    expect(textosDeAvisosDeDeclaracion([aviso, aviso])).toHaveLength(1);
    expect(textoDelAvisoDeDeclaracion(aviso)).toContain('2 aprobaciones');
  });
});
