import { describe, expect, it } from 'vitest';
import { detalleDeLaEntrada, FILTROS_DE_BITACORA, nombreDeLaAccion, nombreDeLaEntrada } from './entrada-de-bitacora';

const entrada = (detalle: unknown, accion = 'escritura') => ({
  id: 'abcdef12-0000-0000-0000-000000000000',
  accion,
  detalle,
});

describe('bitácora de soporte', () => {
  it('dice con palabras las acciones conocidas y deja el código de las demás', () => {
    expect(nombreDeLaAccion('escritura_rechazada')).toBe('Operación negada');
    expect(nombreDeLaAccion('correo.servidor.guardar')).toBe('correo.servidor.guardar');
  });

  it('llama negada a la operación que terminó en 403', () => {
    expect(nombreDeLaEntrada(entrada({ estado: 403 }, 'escritura_resultado'))).toBe('Operación negada');
    expect(nombreDeLaEntrada(entrada({ estado: 201 }, 'escritura_resultado'))).toBe('Resultado de la operación');
  });

  it('dice qué registro se tocó, con qué permiso y el número del intento', () => {
    const peticion = {
      metodo: 'PUT',
      ruta: '/api/bancos/cuentas-bancarias/:cuentaBancariaId',
      ids: { cuentaBancariaId: 'c-7' },
      permisos: ['bancos.cuentas-bancarias.editar'],
    };

    expect(detalleDeLaEntrada(entrada(peticion))).toEqual([
      'PUT /api/bancos/cuentas-bancarias/:cuentaBancariaId',
      'cuentaBancariaId: c-7',
      'Permiso: bancos.cuentas-bancarias.editar',
      'Intento abcdef12',
    ]);
  });

  it('el resultado lleva el código y a qué intento responde', () => {
    const resultado = { metodo: 'POST', ruta: '/api/x', ids: {}, permisos: [], intento: '12345678-9', estado: 403 };

    expect(detalleDeLaEntrada(entrada(resultado, 'escritura_resultado'))).toEqual([
      'POST /api/x (403)',
      'Del intento 12345678',
    ]);
  });

  it('distingue el ensayo de la importación que guarda', () => {
    const importar = (ensayo: boolean) =>
      detalleDeLaEntrada(entrada({ metodo: 'POST', ruta: '/api/x/importar', ensayo }, 'escritura_rechazada'));

    expect(importar(true)).toContain('Solo ensayo: no guardó');
    expect(importar(false)).toContain('Importación que guarda');
  });

  it('de las demás acciones muestra sus datos, y nada si no hay', () => {
    expect(detalleDeLaEntrada(entrada({ clave: 'x', valores: {} }, 'correo.servidor.guardar'))).toEqual(['clave: x']);
    expect(detalleDeLaEntrada(entrada(null, 'entrada_empresa'))).toEqual([]);
  });

  it('ofrece ver todo o un tipo de entrada', () => {
    const valores = FILTROS_DE_BITACORA.map((filtro) => filtro.valor);

    expect(valores).toEqual(['', 'entradas', 'escrituras', 'rechazos', 'otras']);
  });
});
