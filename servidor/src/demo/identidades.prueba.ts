import { describe, expect, it } from 'vitest';
import { esDpiValido } from '../modulos/core/compartido/dominio/objetos-valor/dpi.js';
import { esNitValido, normalizarNit } from '../modulos/core/compartido/dominio/objetos-valor/nit.js';
import { CUENTAS_DE_DEMO } from './cuentas-datos.js';
import { cuentaBancariaDeDemo, dpiDeDemo, nitDeDemo, personaDeDemo, telefonoDeDemo } from './identidades.js';

const hasta = <T>(cantidad: number, armar: (n: number) => T): T[] =>
  Array.from({ length: cantidad }, (_, i) => armar(i));
const sinRepetidos = (valores: unknown[]) => new Set(valores).size === valores.length;

describe('datos inventados', () => {
  it('los NIT son válidos, distintos y del rango 99999', () => {
    const nits = hasta(200, (i) => nitDeDemo(i + 1));
    expect(nits.every((nit) => esNitValido(normalizarNit(nit)) && /^99999\d{5}-[\dK]$/.test(nit))).toBe(true);
    expect(sinRepetidos(nits)).toBe(true);
    expect(nits.slice(0, 2)).toEqual(['9999900001-0', '9999900002-9']);
    expect(nits[6]).toBe('9999900007-K');
  });

  it('los DPI son válidos, distintos y empiezan con 9999', () => {
    const dpis = hasta(200, (i) => dpiDeDemo(i + 1));
    expect(dpis.every((dpi) => esDpiValido(dpi) && dpi.startsWith('9999') && dpi.endsWith('1901'))).toBe(true);
    expect(sinRepetidos(dpis)).toBe(true);
    expect(dpis[0]).toBe('9999000131901');
  });

  it('las personas no se repiten y los teléfonos y cuentas no sirven', () => {
    const personas = hasta(110, (i) => personaDeDemo(i).apellidos);
    expect(sinRepetidos(personas)).toBe(true);
    expect(telefonoDeDemo(7)).toBe('0000-0007');
    expect(cuentaBancariaDeDemo(3)).toBe('000-000003-0');
  });

  it('toda cuenta y empresa dice que es de ejemplo, con NIT y usuarios sin repetir', () => {
    const empresas = CUENTAS_DE_DEMO.flatMap((cuenta) => cuenta.empresas);
    const nombres = [...CUENTAS_DE_DEMO, ...empresas].map(({ nombre }) => nombre);
    expect(nombres.filter((nombre) => !nombre.endsWith('(ejemplo)'))).toEqual([]);
    expect(sinRepetidos(empresas.map(({ nit }) => nit))).toBe(true);
    const usuarios = CUENTAS_DE_DEMO.flatMap((c) => [c.propietario, ...c.empleados]).map((u) => u.usuario);
    expect(sinRepetidos(usuarios)).toBe(true);
    expect(usuarios).toHaveLength(7);
  });
});
