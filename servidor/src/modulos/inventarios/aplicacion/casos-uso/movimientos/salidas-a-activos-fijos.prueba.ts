import { beforeEach, describe, expect, it } from 'vitest';
import { ActivoDeSalidaInvalido, RecalculoCambiaSalidaDeObra } from '../../../dominio/errores-de-activo-fijo.js';
import { DestinoNoDisponible, DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import { ARTICULO, BODEGA, EscenarioDelKardex } from '../../../pruebas/escenario-del-kardex.js';

let e: EscenarioDelKardex;

const ACTIVO = 'activo-1';

beforeEach(async () => {
  e = new EscenarioDelKardex();
  e.activosFijos.activo = true;
  e.activosFijos.activos.set(ACTIVO, {
    activoId: ACTIVO,
    codigo: 'AF-0001',
    descripcion: 'Bodega nueva',
    estado: 'en_construccion',
  });
  await e.registrarEntrada();
});

const aObra = (cambios = {}) =>
  e.registrarSalida('10', {
    destino: 'obra_de_activo_fijo',
    conceptoDeGastoId: null,
    activoFijoId: ACTIVO,
    usoDeLaObra: 'material_de_obra',
    ...cambios,
  });

describe('salida a obra o uso propio', () => {
  it('le manda a Activos fijos el costo de lo que salió, con el documento y la fecha', async () => {
    const documento = await aObra();

    expect(documento).toMatchObject({ destino: 'obra_de_activo_fijo', activoFijoId: ACTIVO, costoTotal: '20.00' });
    expect(e.activosFijos.costosRecibidos).toEqual([
      {
        activoId: ACTIVO,
        documentoDeInventarioId: documento.id,
        fecha: '2026-09-02',
        montoCentavos: 2000,
        claseDeCosto: 'construccion',
      },
    ]);
  });

  it('la mercadería para uso propio llega a Activos fijos como costo de clase adquisición (U-6)', async () => {
    await aObra({ usoDeLaObra: 'mercaderia_para_uso_propio' });

    expect(e.activosFijos.costosRecibidos[0]).toMatchObject({ claseDeCosto: 'adquisicion' });
  });

  it('exige decir qué es lo que sale a la obra (U-6)', async () => {
    await expect(aObra({ usoDeLaObra: null })).rejects.toThrow(/material de obra o mercadería para uso propio/);
    expect(e.activosFijos.costosRecibidos).toEqual([]);
  });

  it('avisa, sin impedir la salida, si el artículo tiene entradas sin documento en el mes (U-6)', async () => {
    const documento = await aObra();

    expect(documento.avisos).toEqual([expect.stringContaining('entradas sin documento')]);
  });

  it('no ofrece el destino con Activos fijos inactivo', async () => {
    e.activosFijos.activo = false;

    await expect(aObra()).rejects.toThrow(DestinoNoDisponible);
    expect(e.activosFijos.costosRecibidos).toEqual([]);
  });

  it('pide el activo y rechaza el que no existe, o el que ya no está en construcción', async () => {
    e.activosFijos.activos.set('en-uso', {
      activoId: 'en-uso',
      codigo: 'AF-0002',
      descripcion: 'Tractor',
      estado: 'en_uso',
    });

    await expect(aObra({ activoFijoId: null })).rejects.toThrow(DocumentoInvalido);
    await expect(aObra({ activoFijoId: 'no-existe' })).rejects.toThrow(ActivoDeSalidaInvalido);
    await expect(aObra({ activoFijoId: 'en-uso' })).rejects.toThrow(/no está en construcción/);
    expect(e.kardex.existenciaDe(...ubicacion())).toBe(1_000_000n);
  });

  it('al anularla avisa a Activos fijos; si este rechaza, la salida sigue vigente', async () => {
    const documento = await aObra();
    e.activosFijos.falloAlAnular = new Error('El activo ya se puso en uso');

    await expect(e.anular('salida_por_consumo', documento.id)).rejects.toThrow('El activo ya se puso en uso');
    expect(e.kardex.existenciaDe(...ubicacion())).toBe(900_000n);

    e.activosFijos.falloAlAnular = null;
    await e.anular('salida_por_consumo', documento.id);
    expect(e.activosFijos.avisosDeAnulacion).toEqual([{ documentoId: documento.id, activoId: ACTIVO }]);
    expect(e.kardex.existenciaDe(...ubicacion())).toBe(1_000_000n);
  });
});

describe('recálculo de una salida a obra', () => {
  it('rechaza una entrada anterior que cambiaría su costo', async () => {
    await aObra();

    const cambiaElCosto = e.registrarEntrada({ fecha: '2026-08-31', renglones: e.compra('100', '400.00') });

    await expect(cambiaElCosto).rejects.toThrow(RecalculoCambiaSalidaDeObra);
  });

  it('acepta una entrada anterior que no cambia su costo', async () => {
    const documento = await aObra();

    await e.registrarEntrada({ fecha: '2026-08-31', renglones: e.compra('100', '200.00') });

    expect(await e.kardex.movimientosDelDocumento(documento.id)).toHaveLength(1);
  });
});

describe('salida a mantenimiento de un activo', () => {
  const mantenimiento = (cambios = {}) =>
    e.registrarSalida('5', { destino: 'mantenimiento_de_activo_fijo', activoFijoId: ACTIVO, ...cambios });

  it('lleva el concepto de gasto y el activo, y no le suma costo', async () => {
    const documento = await mantenimiento();

    expect(documento).toMatchObject({ destino: 'mantenimiento_de_activo_fijo', activoFijoId: ACTIVO });
    expect(documento.conceptoDeGastoId).toBe('concepto-1');
    expect(e.activosFijos.costosRecibidos).toEqual([]);
  });

  it('no acepta un activo dado de baja y propone el concepto de gasto del artículo si no se elige', async () => {
    e.activosFijos.activos.set('baja', {
      activoId: 'baja',
      codigo: 'AF-0003',
      descripcion: 'Vieja',
      estado: 'dado_de_baja',
    });

    await expect(mantenimiento({ activoFijoId: 'baja' })).rejects.toThrow(/dado de baja/);
    expect(await mantenimiento({ conceptoDeGastoId: null })).toMatchObject({ conceptoDeGastoId: 'concepto-1' });
  });

  it('anularla no avisa a Activos fijos (es gasto: no dejó costo en el activo)', async () => {
    const documento = await mantenimiento();

    await e.anular('salida_por_consumo', documento.id);

    expect(e.activosFijos.avisosDeAnulacion).toEqual([]);
  });
});

const ubicacion = (): [string, string] => [BODEGA, ARTICULO];
