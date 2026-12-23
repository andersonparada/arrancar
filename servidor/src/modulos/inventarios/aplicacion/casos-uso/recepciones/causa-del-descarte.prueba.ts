import { beforeEach, describe, expect, it } from 'vitest';
import { CausaDeDescarteNoAplica, CausaDeDescarteObligatoria } from '../../../dominio/errores-de-recepcion.js';
import { EscenarioDeRecepciones } from '../../../pruebas/escenario-de-recepciones.js';

let e: EscenarioDeRecepciones;

/** Empresa que empezó el 01/10/2026: la factura del escenario (01/09/2026) es anterior. */
beforeEach(() => {
  e = new EscenarioDeRecepciones();
  e.base.cargaInicial.fechaDeInicio = '2026-10-01';
  e.factura('l1', 20_000n, { enPuente: true });
});

describe('descartar una compra anterior al inicio (INV-5d)', () => {
  it('sin causa en la petición queda la propuesta: la manda al libro, la guarda y la audita', async () => {
    const resultado = await e.descartar('l1');

    expect(resultado.causa).toBe('saldos_iniciales');
    expect(resultado.avisos[0]).toContain('no vuelve a ser gasto');
    expect(e.libro.cambiosDeMarca).toMatchObject([{ causaDelDescarte: 'saldos_iniciales' }]);
    expect(e.libro.descartes).toMatchObject([{ causa: 'saldos_iniciales', estabaEnElPuente: true }]);
    expect(e.base.auditoria.entradas).toMatchObject([{ anterior: { causa: 'saldos_iniciales' } }]);
  });

  it('con `ninguna` obliga a elegir y no queda nada', async () => {
    e.causaPropuesta = 'ninguna';

    await expect(e.descartar('l1')).rejects.toBeInstanceOf(CausaDeDescarteObligatoria);

    expect(e.libro.descartes).toEqual([]);
    expect(e.libro.cambiosDeMarca).toEqual([]);
    await expect(e.descartar('l1', 'Gasto', 'gasto')).resolves.toMatchObject({ causa: 'gasto' });
  });

  it('avisa de las notas sin marca solo con el aviso encendido', async () => {
    e.notasDeLaFactura = [{ documento: 'S-7', sinMarca: true, descartada: false }];
    const conAviso = await e.descartar('l1');
    await e.devolverALaBandeja('l1');
    e.avisaNotaSinMarca = false;

    const sinAviso = await e.descartar('l1');

    expect(conAviso.avisos.join(' ')).toContain('S-7 sin marca');
    expect(sinAviso.avisos).toHaveLength(1);
  });

  it('al devolver manda la causa del descarte, la audita y avisa', async () => {
    await e.descartar('l1');
    e.notasDeLaFactura = [{ documento: 'S-7', sinMarca: false, descartada: true }];

    const { avisos } = await e.devolverALaBandeja('l1');

    expect(e.libro.cambiosDeMarca.at(-1)).toMatchObject({
      esInventario: true,
      causaDelDescarte: 'saldos_iniciales',
    });
    expect(e.base.auditoria.entradas.at(-1)).toMatchObject({ anterior: { causaDelDescarte: 'saldos_iniciales' } });
    expect(avisos).toHaveLength(2);
  });
});

describe('descartar una compra posterior al inicio', () => {
  beforeEach(() => {
    e.base.cargaInicial.fechaDeInicio = '2026-01-01';
  });

  it('sin la casilla va al gasto, aunque la empresa proponga los saldos iniciales, y `gasto` no aplica', async () => {
    await expect(e.descartar('l1', 'Gasto', 'gasto')).rejects.toBeInstanceOf(CausaDeDescarteNoAplica);

    await expect(e.descartar('l1')).resolves.toMatchObject({ causa: null });
  });

  it('con la casilla fuera de plazo y sin saldos iniciales se guarda con los dos avisos', async () => {
    e.haySaldos = false;

    const { causa, avisos } = await e.descartar('l1', 'Contada', 'saldos_iniciales');

    expect(causa).toBe('saldos_iniciales');
    expect(avisos).toHaveLength(3);
  });
});
