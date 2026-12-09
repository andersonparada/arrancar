import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/conceptos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let contador = 0;

const datos = (cambios: Record<string, unknown> = {}) => {
  contador += 1;
  return {
    codigo: `FORM_${contador}`,
    nombre: `Fórmula ${contador}`,
    nombreEnRecibo: null,
    tipo: 'ingreso',
    naturaleza: 'bonificacion_voluntaria',
    formaDeCalculo: 'monto_fijo',
    referenciaDeProductividad: null,
    valor: '100',
    proporcional: true,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: null,
    formulaTexto: null,
    ordenEnRecibo: 500,
    imprimir: true,
    activo: true,
    ...cambios,
  };
};

const conFormula = (formulaTexto: string, cambios: Record<string, unknown> = {}) =>
  datos({ formaDeCalculo: 'formula', valor: null, formulaTexto, ...cambios });

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Fórmulas', usuario: 'propietarioformulas', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Fórmulas ajena',
    usuario: 'propietarioformulasajena',
    modulos,
  });
});

describe('conceptos con fórmula por API', () => {
  it('guarda la fórmula, la devuelve en la lista y marca la que usa la afiliación', async () => {
    const creado = await cuenta.propietario.post(RUTA, conFormula('si(afiliado_igss = 1, 100, 150)'));

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo).toMatchObject({
      formaDeCalculo: 'formula',
      formulaTexto: 'si(afiliado_igss = 1, 100, 150)',
      usaAfiliacion: true,
    });
    const lista = (await cuenta.propietario.get(RUTA)).cuerpo as Array<{ id: string }>;
    expect(lista.find((c) => c.id === creado.cuerpo.id)).toEqual(creado.cuerpo);
  });

  it('rechaza una fórmula inválida con su código', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, conFormula('salario_base ^ 2'));

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('formula_invalida');
  });

  it('una fórmula puede nombrar a otro concepto, y el círculo se rechaza', async () => {
    const base = await cuenta.propietario.post(RUTA, datos({ codigo: 'BASE_FORM' }));
    const derivado = await cuenta.propietario.post(RUTA, conFormula('BASE_FORM * 0.1', { codigo: 'DERIV_FORM' }));

    const cierre = await cuenta.propietario.put(`${RUTA}/${base.cuerpo.id}`, {
      ...conFormula('DERIV_FORM + 1', { codigo: 'BASE_FORM' }),
      nombre: base.cuerpo.nombre,
    });
    const eliminar = await cuenta.propietario.delete(`${RUTA}/${base.cuerpo.id}`);

    expect(derivado.estado).toBe(201);
    expect(cierre.estado).toBe(400);
    expect(cierre.cuerpo.error.codigo).toBe('formula_con_ciclo');
    expect(eliminar.estado).toBe(422);
    expect(eliminar.cuerpo.error.codigo).toBe('concepto_en_uso');
  });

  it('rechaza nombrar un concepto de otra cuenta', async () => {
    await otraCuenta.propietario.post(RUTA, datos({ codigo: 'AJENO_FORM' }));

    const respuesta = await cuenta.propietario.post(RUTA, conFormula('AJENO_FORM * 2'));

    expect(respuesta.estado).toBe(400);
  });
});

describe('probar fórmula por API', () => {
  const probar = (formulaTexto: string, extra: Record<string, unknown> = {}) =>
    cuenta.propietario.post(`${RUTA}/probar-formula`, { formulaTexto, ...extra });

  it('calcula con los datos de ejemplo y no guarda nada', async () => {
    const antes = (await cuenta.propietario.get(RUTA)).cuerpo.length;

    const respuesta = await probar('min(SUELDO * 0.10, 500)', { conceptos: { SUELDO: '3500' } });

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ resultado: '350.00', faltantes: [] });
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toHaveLength(antes);
  });

  it('dice qué datos faltan en vez de inventarlos', async () => {
    const respuesta = await probar('salario_base / dias_pagados');

    expect(respuesta.cuerpo).toMatchObject({ resultado: null, faltantes: ['salario_base', 'dias_pagados'] });
  });

  it('responde los errores de la fórmula con su código', async () => {
    const dividir = await probar('1 / dias_pagados', { variables: { dias_pagados: '0' } });
    const negativo = await probar('1 - 2');
    const malo = await probar('eval(1)');

    expect(dividir.estado).toBe(422);
    expect(dividir.cuerpo.error.codigo).toBe('formula_division_por_cero');
    expect(negativo.cuerpo.error.codigo).toBe('formula_resultado_invalido');
    expect(malo.estado).toBe(400);
  });

  it('rechaza un texto de más de 300 caracteres y datos de ejemplo desmedidos', async () => {
    const largo = await probar('1'.repeat(301));
    const mucho = Object.fromEntries(Array.from({ length: 61 }, (_, i) => [`dato${i}`, '1']));

    expect(largo.estado).toBe(400);
    expect((await probar('1', { variables: mucho })).estado).toBe(400);
  });

  it('exige sesión y el permiso de ver conceptos', async () => {
    const sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Conceptos',
      permisos: ['planilla.datos-patronales.ver'],
    });

    expect((await sinPermiso.post(`${RUTA}/probar-formula`, { formulaTexto: '1' })).estado).toBe(403);
  });

  it('limita las pruebas por minuto y usuario', async () => {
    const usuario = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Probador',
      apellidos: 'Frecuente',
      permisos: ['planilla.conceptos.ver'],
    });
    const estados: number[] = [];

    for (let i = 0; i < 31; i += 1) {
      estados.push((await usuario.post(`${RUTA}/probar-formula`, { formulaTexto: '1' })).estado);
    }

    expect(estados.slice(0, 30).every((estado) => estado === 200)).toBe(true);
    expect(estados[30]).toBe(429);
  });
});
