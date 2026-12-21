import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { definirConfiguracion, type DefinicionModulo } from './definicion-modulo.js';
import { RegistroModulos } from './registro-modulos.js';

const variable = (clave: string, extra: { requeridaParaOperar?: boolean; predeterminado?: number | null } = {}) =>
  definirConfiguracion({
    clave,
    descripcion: '',
    esquema: z.number().nullable(),
    predeterminado: null,
    niveles: ['empresa'],
    ...extra,
  });

const modulo = (clave: string, configuracion: DefinicionModulo['configuracion']): DefinicionModulo => ({
  clave,
  nombre: clave,
  descripcion: '',
  permisos: [{ clave: `${clave}.ver`, descripcion: '' }],
  configuracion,
});

describe('configuración requerida para operar', () => {
  it('solo entrega las marcadas de los módulos indicados', () => {
    const registro = new RegistroModulos([
      modulo('uno', [variable('uno.a.tarifa', { requeridaParaOperar: true }), variable('uno.a.otra')]),
      modulo('dos', [variable('dos.a.tarifa', { requeridaParaOperar: true })]),
    ]);

    expect(registro.configuracionesRequeridasDe(['uno']).map((v) => v.clave)).toEqual(['uno.a.tarifa']);
    expect(registro.configuracionesRequeridasDe([])).toEqual([]);
  });

  it('falla al arrancar si una requerida tiene un predeterminado distinto de null', () => {
    const definicion = modulo('uno', [variable('uno.a.tarifa', { requeridaParaOperar: true, predeterminado: 5 })]);

    expect(() => new RegistroModulos([definicion])).toThrow(/uno\.a\.tarifa.*null/);
  });
});
