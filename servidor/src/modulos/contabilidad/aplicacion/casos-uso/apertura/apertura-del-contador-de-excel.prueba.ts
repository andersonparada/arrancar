import { beforeEach, describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { AperturaDelContadorYaExiste, ContabilidadSinIniciar } from '../../../dominio/errores.js';
import { PartidaInvalida } from '../../../dominio/errores-de-partida.js';
import { armarEscenarioDeApertura, operador } from '../../../pruebas/escenario-de-apertura.soporte.js';
import { ImportarAperturaDelContador, ListarLineasDeAperturaParaExcel } from './apertura-del-contador-de-excel.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeApertura>>;
let e: Escenario;
let importar: ImportarAperturaDelContador;

const fila = (cuentaId: string, cambios: Partial<Parameters<ImportarAperturaDelContador['ejecutar']>[1]> = {}) => ({
  cuentaId,
  debe: null,
  haber: null,
  terceroId: null,
  descripcion: null,
  ...cambios,
});

beforeEach(async () => {
  e = await armarEscenarioDeApertura();
  importar = new ImportarAperturaDelContador({
    inicios: e.inicios,
    consultas: e.partidas,
    apertura: e.apertura,
    crear: e.crear,
    editar: e.editar,
  });
});

describe('importar la partida de apertura desde Excel', () => {
  it('la primera fila crea el borrador de apertura con la fecha de inicio y las demás agregan sus líneas', async () => {
    const importacion = { ...operador };

    await importar.ejecutar(importacion, fila(e.banco.id, { debe: '1500' }));
    await importar.ejecutar(importacion, fila(e.caja.id, { debe: '250.5', descripcion: 'Caja general' }));
    const ultima = await importar.ejecutar(importacion, fila(e.cuentasDeApertura.capital.id, { haber: '1750.50' }));

    expect(e.partidas.todas()).toHaveLength(1);
    expect(ultima).toMatchObject({
      tipo: 'apertura',
      estado: 'borrador',
      fecha: '2026-01-01',
      glosa: 'Partida de apertura',
    });
    expect(ultima.lineas.map(({ cuentaId, debe, haber }) => [cuentaId, debe, haber])).toEqual([
      [e.banco.id, '1500.00', '0.00'],
      [e.caja.id, '250.50', '0.00'],
      [e.cuentasDeApertura.capital.id, '0.00', '1750.50'],
    ]);
    expect(ultima.lineas[1]?.descripcion).toBe('Caja general');
  });

  it('cada importación escribe su propia partida: otra ya escrita lo impide', async () => {
    await importar.ejecutar({ ...operador }, fila(e.banco.id, { debe: '100' }));

    await expect(importar.ejecutar({ ...operador }, fila(e.caja.id, { debe: '100' }))).rejects.toThrow(
      AperturaDelContadorYaExiste,
    );
  });

  it('una partida anulada no impide importar otra', async () => {
    const primera = await importar.ejecutar({ ...operador }, fila(e.banco.id, { debe: '100' }));
    // La anulada deja de contar: se contabiliza y se anula.
    await e.editar.ejecutar(operador, primera.id, {
      solicitud: {
        tipo: 'apertura',
        fecha: '2026-01-01',
        glosa: 'x',
        lineas: [
          { cuentaId: e.banco.id, debe: '100', haber: '0' },
          { cuentaId: e.caja.id, debe: '0', haber: '100' },
        ],
      },
      permisos: { enCuentasDeControl: true, aprobarPropias: false },
    });
    await e.contabilizar.ejecutar(operador, primera.id, { enCuentasDeControl: true });
    await e.anular.ejecutar(operador, primera.id, { motivo: 'Mal', permisos: { enCuentasDeControl: true } });

    const otra = await importar.ejecutar({ ...operador }, fila(e.banco.id, { debe: '200' }));

    expect(otra.id).not.toBe(primera.id);
  });

  it('una fila con Debe y Haber, o con ninguno, la rechaza la partida', async () => {
    await expect(importar.ejecutar({ ...operador }, fila(e.banco.id, { debe: '10', haber: '10' }))).rejects.toThrow(
      PartidaInvalida,
    );
    await expect(importar.ejecutar({ ...operador }, fila(e.banco.id))).rejects.toThrow(PartidaInvalida);
  });

  it('sin la contabilidad iniciada no importa', async () => {
    e.inicios.vaciar();

    await expect(importar.ejecutar({ ...operador }, fila(e.banco.id, { debe: '100' }))).rejects.toThrow(
      ContabilidadSinIniciar,
    );
  });
});

describe('exportar la partida de apertura', () => {
  it('trae las líneas de lo que escribió el contador, una por fila', async () => {
    const importacion = { ...operador };
    await importar.ejecutar(importacion, fila(e.banco.id, { debe: '100', descripcion: 'Bancos' }));
    await importar.ejecutar(importacion, fila(e.caja.id, { haber: '100' }));

    const lineas = await new ListarLineasDeAperturaParaExcel({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      apertura: e.apertura,
    }).ejecutar(operador);

    expect(
      lineas.map(({ cuentaCodigo, debe, haber, descripcion }) => [cuentaCodigo, debe, haber, descripcion]),
    ).toEqual([
      ['1.1', '100.00', '0.00', 'Bancos'],
      ['1.2', '0.00', '100.00', null],
    ]);
  });
});
