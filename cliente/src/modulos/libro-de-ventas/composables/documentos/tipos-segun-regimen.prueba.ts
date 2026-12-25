import { describe, expect, it } from 'vitest';
import type { TiposDelRegimen } from '../../servicios/tipos-del-regimen';
import { avisoDelDocumento, familiaAProponer, opcionesSegunRegimen } from './tipos-segun-regimen';

const tipos = (cambio: Partial<TiposDelRegimen>): TiposDelRegimen => ({
  propuesto: 'FPEQ',
  ofrecidos: ['FPEQ', 'FCAP'],
  motivoSinTipos: null,
  avisos: { FACT: 'Le corresponde FPEQ.' },
  ...cambio,
});

describe('el tipo de documento según el régimen', () => {
  it('propone la familia del régimen', () => {
    expect(familiaAProponer(tipos({}))).toBe('factura_pequeno_contribuyente');
    const primario = tipos({ propuesto: null, ofrecidos: ['FARP', 'FCRP', 'FPEC', 'FCPC'] });
    expect(familiaAProponer(primario)).toBe('factura_primario_pecuario');
    expect(familiaAProponer(tipos({ propuesto: null, ofrecidos: [] }))).toBeNull();
    expect(familiaAProponer(null)).toBeNull();
  });

  it('pone primero la del régimen y aparte las facturas que no caben, sin quitar ninguna', () => {
    const opciones = opcionesSegunRegimen(tipos({}));

    expect(opciones[0]?.valor).toBe('factura_pequeno_contribuyente');
    expect(opciones).toHaveLength(opcionesSegunRegimen(null).length);
    const factura = opciones.find((opcion) => opcion.valor === 'factura');
    expect(factura).toHaveProperty('grupo', 'No corresponden a su régimen');
  });

  it('avisa de la factura que no cabe, con o sin código, y no de un recibo', () => {
    expect(avisoDelDocumento(tipos({}), 'factura', '')).toBe('Le corresponde FPEQ.');
    expect(avisoDelDocumento(tipos({}), 'factura', 'FACT')).toBe('Le corresponde FPEQ.');
    expect(avisoDelDocumento(tipos({}), 'factura_pequeno_contribuyente', 'FPEQ')).toBeNull();
    expect(avisoDelDocumento(tipos({}), 'recibo', '')).toBeNull();
  });
});
