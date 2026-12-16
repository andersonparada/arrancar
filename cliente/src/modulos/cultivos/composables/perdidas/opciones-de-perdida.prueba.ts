import { describe, expect, it } from 'vitest';
import { CAUSAS_DE_PERDIDA, SOPORTES_DE_PERDIDA, opcionesDeCausa, opcionesDeSoporte } from './opciones-de-perdida';

describe('opcionesDeCausa', () => {
  it('empieza con «Elija la causa», ordena por nombre y deja «Otra» al final', () => {
    const opciones = opcionesDeCausa();
    const textos = opciones.map(({ texto }) => texto);

    expect(opciones[0]).toEqual({ valor: null, texto: 'Elija la causa' });
    expect(textos.at(-1)).toBe(CAUSAS_DE_PERDIDA.otra);
    const medio = textos.slice(1, -1);
    expect(medio).toEqual([...medio].sort((a, b) => a.localeCompare(b, 'es')));
    expect(textos).toHaveLength(Object.keys(CAUSAS_DE_PERDIDA).length + 1);
  });
});

describe('opcionesDeSoporte', () => {
  it('pone primero «ninguno» y los demás por nombre', () => {
    const opciones = opcionesDeSoporte();
    const textos = opciones.map(({ texto }) => texto);

    expect(opciones[0]?.valor).toBe('ninguno');
    const resto = textos.slice(1);
    expect(resto).toEqual([...resto].sort((a, b) => a.localeCompare(b, 'es')));
    expect(textos).toHaveLength(Object.keys(SOPORTES_DE_PERDIDA).length);
  });
});
