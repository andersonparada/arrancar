import { describe, expect, it } from 'vitest';
import { camposDelReceptor, correccionPedida, erroresDeLaCorreccion } from './correccion-de-factura';

describe('corrección de la factura', () => {
  it('a consumidor final no exige nada ni manda identificación', () => {
    const campos = camposDelReceptor({ clase: 'cf', identificacion: 'CF', nombre: 'Consumidor final' });
    expect(erroresDeLaCorreccion(campos)).toEqual({});
    expect(correccionPedida(campos, false).receptor).toMatchObject({ clase: 'cf', identificacion: null });
  });

  it('con NIT pide identificación y nombre', () => {
    const errores = erroresDeLaCorreccion({ clase: 'nit', identificacion: ' ', nombre: '' });
    expect(Object.keys(errores)).toEqual(['identificacion', 'nombre']);
    expect(errores.identificacion).toContain('NIT');
  });

  it('solo cambiar la fecha no manda receptor', () => {
    expect(correccionPedida(null, true)).toEqual({ conFechaDeHoy: true });
  });
});
