/** CT-6: el Excel de la partida de apertura del contador (cada fila es una línea de una sola partida en borrador). */
import { beforeAll, describe, expect, it } from 'vitest';
import { filasDeExcel, importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  crearCuentasDeApertura,
  empresaConModulosDeApertura,
  iniciarContabilidadDeApertura,
  RUTA_DE_PARTIDAS,
  type CuentasDeApertura,
  type EmpresaDeApertura,
} from './soporte/escenario-de-apertura-api.js';

const entorno = usarEntornoApi();
const RUTA = '/api/contabilidad/inicio/apertura';
let e: EmpresaDeApertura;
let cuentas: CuentasDeApertura;

const aperturas = async () =>
  (await e.propietario.get(`${RUTA_DE_PARTIDAS}?tipo=apertura&limite=50`)).cuerpo.elementos as Array<{
    id: string;
    estado: string;
    total: string;
  }>;

const filasBuenas = [
  { Cuenta: '1.2', Debe: 1500, Descripción: 'Bancos al inicio' },
  { Cuenta: '1.3', Debe: 250.5 },
  { Cuenta: '1.5', Haber: 1750.5 },
];

beforeAll(async () => {
  e = await empresaConModulosDeApertura(entorno, 'ctaperturaexcel');
  expect((await iniciarContabilidadDeApertura(e)).estado).toBe(200);
  cuentas = await crearCuentasDeApertura(e);
});

describe('importar la partida de apertura', () => {
  it('la plantilla trae las columnas de una línea', async () => {
    const [encabezados] = await filasDeExcel((await e.propietario.get(`${RUTA}/plantilla`)).cuerpo as Buffer);

    expect((encabezados as string[]).map((titulo) => String(titulo).replace('*', '').trim())).toEqual([
      'Cuenta',
      'Debe',
      'Haber',
      'Tercero (NIT)',
      'Descripción',
    ]);
  });

  it('el ensayo no guarda nada y marca por fila lo que la partida rechaza', async () => {
    const buena = await libroConFilas(e.propietario, RUTA, filasBuenas);
    const mala = await libroConFilas(e.propietario, RUTA, [
      { Cuenta: '1.2', Debe: 10, Haber: 10 },
      { Cuenta: '9.9', Debe: 10 },
    ]);

    const ensayo = (await importarExcel(e.propietario, RUTA, { contenido: buena, ensayo: true })).cuerpo;
    const conProblemas = (await importarExcel(e.propietario, RUTA, { contenido: mala, ensayo: false })).cuerpo;

    expect(ensayo).toMatchObject({ filas: 3, guardado: false, errores: [] });
    expect(conProblemas.guardado).toBe(false);
    expect(conProblemas.errores.map((error: { fila: number }) => error.fila)).toEqual([2, 3]);
    expect(await aperturas()).toEqual([]);
  });

  it('importar crea una sola partida de apertura en borrador con todas las líneas, aunque mueva cuentas de control', async () => {
    const libro = await libroConFilas(e.propietario, RUTA, filasBuenas);

    const real = (await importarExcel(e.propietario, RUTA, { contenido: libro, ensayo: false })).cuerpo;

    expect(real).toMatchObject({ filas: 3, guardado: true, errores: [] });
    const [partida] = await aperturas();
    expect(await aperturas()).toHaveLength(1);
    const ficha = (await e.propietario.get(`${RUTA_DE_PARTIDAS}/${partida!.id}`)).cuerpo;
    expect(ficha).toMatchObject({ tipo: 'apertura', estado: 'borrador', fecha: '2026-01-01', total: '1750.50' });
    expect(
      ficha.lineas.map((l: { cuentaId: string; debe: string; haber: string }) => [l.cuentaId, l.debe, l.haber]),
    ).toEqual([
      [cuentas.banco, '1500.00', '0.00'],
      [cuentas.puente, '250.50', '0.00'],
      [cuentas.capital, '0.00', '1750.50'],
    ]);
    expect(ficha.lineas[0].descripcion).toBe('Bancos al inicio');
  });

  it('con una partida de apertura ya escrita, importar otra se rechaza', async () => {
    const libro = await libroConFilas(e.propietario, RUTA, filasBuenas);

    const otra = (await importarExcel(e.propietario, RUTA, { contenido: libro, ensayo: false })).cuerpo;

    expect(otra.guardado).toBe(false);
    expect(otra.errores[0].mensaje).toContain('Ya hay una partida de apertura');
    expect(await aperturas()).toHaveLength(1);
  });
});

describe('exportar la partida de apertura', () => {
  it('trae las líneas de lo que escribió el contador', async () => {
    const exportado = (await e.propietario.get(`${RUTA}/exportar`)).cuerpo as Buffer;

    const filas = await filasDeExcel(exportado);

    expect(filas.slice(1).map(([cuenta, debe, haber]) => [cuenta, debe, haber])).toEqual([
      ['1.2', 1500, 0],
      ['1.3', 250.5, 0],
      ['1.5', 0, 1750.5],
    ]);
  });
});

describe('permisos del Excel de la apertura', () => {
  it('importar pide inicio.importar y exportar, inicio.exportar', async () => {
    const solo = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Solo',
      apellidos: 'Ve',
      permisos: ['contabilidad.inicio.ver', 'contabilidad.inicio.exportar'],
    });

    expect((await solo.get(`${RUTA}/exportar`)).estado).toBe(200);
    expect((await solo.get(`${RUTA}/plantilla`)).estado).toBe(403);
  });
});
