import { describe, expect, it } from 'vitest';
import { detalleDeLaEntrada, FILTROS_DE_BITACORA, nombreDeLaAccion } from './entrada-de-bitacora';

describe('bitácora de soporte', () => {
  it('dice con palabras las acciones conocidas y deja el código de las demás', () => {
    expect(nombreDeLaAccion('escritura_rechazada')).toBe('Operación negada');
    expect(nombreDeLaAccion('correo.servidor.guardar')).toBe('correo.servidor.guardar');
  });

  it('resume la petición, con el código de respuesta si lo tiene', () => {
    const peticion = { metodo: 'POST', ruta: '/api/bancos/notas' };

    expect(detalleDeLaEntrada(peticion)).toBe('POST /api/bancos/notas');
    expect(detalleDeLaEntrada({ ...peticion, estado: 403 })).toBe('POST /api/bancos/notas (403)');
    expect(detalleDeLaEntrada({ clave: 'x' })).toBe('');
    expect(detalleDeLaEntrada(null)).toBe('');
  });

  it('ofrece ver todo o un tipo de entrada', () => {
    expect(FILTROS_DE_BITACORA.map((filtro) => filtro.valor)).toEqual(['', 'entradas', 'escrituras', 'rechazos']);
  });
});
