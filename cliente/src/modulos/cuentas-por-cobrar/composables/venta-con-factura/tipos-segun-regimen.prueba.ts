import { describe, expect, it } from 'vitest';
import type { TiposDeFactura } from '../../servicios/tipos-de-venta-con-factura';
import { avisoDelTipo, opcionesDelTipo, tipoAProponer } from './tipos-segun-regimen';

const tipos = (cambio: Partial<TiposDeFactura>): TiposDeFactura => ({
  regimenIva: 'pequeno_contribuyente',
  propuesto: 'FPEQ',
  ofrecidos: ['FPEQ', 'FCAP'],
  motivoSinTipos: null,
  avisos: { FACT: 'Le corresponde FPEQ o FCAP.' },
  ...cambio,
});
const primario = tipos({ propuesto: null, ofrecidos: ['FARP', 'FCRP', 'FPEC', 'FCPC'], avisos: {} });
const valores = (opciones: { valor: string }[]) => opciones.map((opcion) => opcion.valor).sort();

describe('el tipo que se propone', () => {
  it('pequeño contribuyente: FPEQ, salvo que la empresa use otro que también cabe', () => {
    expect(tipoAProponer(tipos({}), null)).toBe('FPEQ');
    expect(tipoAProponer(tipos({}), 'FCAP')).toBe('FCAP');
  });

  it('no arrastra un tipo que no cabe en el régimen', () => {
    expect(tipoAProponer(tipos({}), 'FACT')).toBe('FPEQ');
  });

  it('primario y pecuario: ninguno la primera vez, luego el último usado', () => {
    expect(tipoAProponer(primario, null)).toBe('');
    expect(tipoAProponer(primario, 'FPEC')).toBe('FPEC');
  });

  it('sin régimen o no afiliado: ninguno', () => {
    expect(tipoAProponer(tipos({ propuesto: null, ofrecidos: [] }), 'FACT')).toBe('');
  });
});

describe('los tipos que se ofrecen', () => {
  it('solo los del régimen, hasta pedir otro', () => {
    expect(valores(opcionesDelTipo(tipos({}), 'FPEQ', false))).toEqual(['FCAP', 'FPEQ']);
    expect(opcionesDelTipo(tipos({}), 'FPEQ', true)).toHaveLength(8);
  });

  it('todos si el elegido ya no cabe o no se pudo preguntar', () => {
    expect(opcionesDelTipo(tipos({}), 'FACT', false)).toHaveLength(8);
    expect(opcionesDelTipo(null, '', false)).toHaveLength(8);
  });

  it('avisa solo del que no cabe', () => {
    expect(avisoDelTipo(tipos({}), 'FACT')).toBe('Le corresponde FPEQ o FCAP.');
    expect(avisoDelTipo(tipos({}), 'FPEQ')).toBeNull();
    expect(avisoDelTipo(tipos({}), '')).toBeNull();
  });
});
