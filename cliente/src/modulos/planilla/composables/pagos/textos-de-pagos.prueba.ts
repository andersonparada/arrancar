import { describe, expect, it } from 'vitest';
import { textoDelAvisoDePago, textosDeAvisos } from './textos-de-pagos';

describe('textoDelAvisoDePago', () => {
  it('nombra a la persona en los avisos de cuenta', () => {
    expect(textoDelAvisoDePago({ codigo: 'cuenta_reciente', detalle: 'Ana López' })).toContain('Ana López');
    expect(textoDelAvisoDePago({ codigo: 'cuenta_repetida', detalle: 'Luis' })).toContain('Luis');
  });

  it('muestra tal cual la frase del servidor', () => {
    const aviso = { codigo: 'aprobo_y_paga', detalle: 'Usted aprobó esta planilla y también la paga' };
    expect(textoDelAvisoDePago(aviso)).toBe(aviso.detalle);
  });

  it('un código desconocido muestra el detalle', () => {
    expect(textoDelAvisoDePago({ codigo: 'nuevo', detalle: 'Algo' })).toBe('Algo');
  });

  it('concuerda el número de aprobaciones', () => {
    expect(textoDelAvisoDePago({ codigo: 'requiere_aprobacion_en_bancos', detalle: '1' })).toContain('1 aprobación');
    expect(textoDelAvisoDePago({ codigo: 'requiere_aprobacion_en_bancos', detalle: '2' })).toContain('2 aprobaciones');
  });
});

describe('textosDeAvisos', () => {
  it('no repite el mismo aviso', () => {
    const aviso = { codigo: 'cuenta_repetida', detalle: 'Luis' };
    expect(textosDeAvisos([aviso, aviso])).toHaveLength(1);
  });
});
