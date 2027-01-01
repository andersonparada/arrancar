import { describe, expect, it } from 'vitest';
import { errorDeRegimenEnElTipo, tipoAlElegirProveedor } from './tipo-propuesto';

describe('el tipo de documento según quién factura', () => {
  it('propone el de pequeño contribuyente y vuelve a factura con un proveedor del régimen general', () => {
    const pequeno = tipoAlElegirProveedor('FACT', 'FACT', 'pequeno_contribuyente');

    expect(pequeno).toBe('FPEQ');
    expect(tipoAlElegirProveedor(pequeno, pequeno, 'general')).toBe('FACT');
  });

  it('propone el del régimen primario y el del pecuario', () => {
    expect(tipoAlElegirProveedor('FACT', 'FACT', 'primario')).toBe('FARP');
    expect(tipoAlElegirProveedor('FACT', 'FACT', 'pecuario')).toBe('FPEC');
  });

  it('no pisa lo que el usuario escogió a mano', () => {
    expect(tipoAlElegirProveedor('RECIBO', 'FACT', 'pequeno_contribuyente')).toBe('RECIBO');
  });

  it('sin datos del régimen queda en factura', () => {
    expect(tipoAlElegirProveedor('FPEQ', 'FPEQ', null)).toBe('FACT');
  });

  it('pone el error en el campo del tipo hasta que se confirme el cambio de régimen', () => {
    const problema = { tipo: 'regimen' as const, mensaje: 'El proveedor es pequeño contribuyente.' };

    expect(errorDeRegimenEnElTipo(problema, false)).toEqual({ tipoDte: problema.mensaje });
    expect(errorDeRegimenEnElTipo(problema, true)).toEqual({});
    expect(errorDeRegimenEnElTipo(null, false)).toEqual({});
  });
});
