import { beforeEach, describe, expect, it } from 'vitest';
import { EscenarioDeSaldos } from '../../../pruebas/escenario-de-saldos.js';
import { AplicarSaldoAFavor } from './aplicar-saldo-a-favor.js';
import { CruzarSaldo } from './cruzar-saldo.js';
import { QuitarAplicacionDeCobro } from './quitar-aplicacion-de-cobro.js';

let e: EscenarioDeSaldos;
beforeEach(() => {
  e = new EscenarioDeSaldos();
});

const aplicar = (cobroId: string, cargoId: string, monto = '50.00') =>
  new AplicarSaldoAFavor(e.comunes()).ejecutar(e.operador, { cobroId, aplicaciones: [{ cargoId, monto }] });

describe('aplicar el saldo a favor', () => {
  it('aplica, avisa a Libro de ventas y publica el evento', async () => {
    const [recibo, factura] = [e.recibo(), e.factura()];
    await aplicar(recibo.id, factura.id);
    expect(e.saldos.aplicaciones).toEqual([expect.objectContaining({ montoCentavos: 5000, vigente: true })]);
    expect(e.libro.ordenes).toEqual([{ documentoId: factura.documentoId, procesado: true }]);
    expect(e.publicador.nombres()).toEqual(['cuentas-por-cobrar.saldo_a_favor_aplicado']);
  });

  it('no repite el par recibo y cargo ni aplica a un cargo de otro cliente', async () => {
    const [recibo, factura] = [e.recibo(), e.factura()];
    await aplicar(recibo.id, factura.id);
    await expect(aplicar(recibo.id, factura.id)).rejects.toMatchObject({ codigo: 'cargo_ya_aplicado_por_este_cobro' });
    const ajena = e.documentos.sembrar({});
    await expect(aplicar(recibo.id, ajena.id)).rejects.toMatchObject({ codigo: 'cargo_no_disponible' });
  });
});

describe('cruce entre clases', () => {
  const cruzar = (cobroId: string, cargoId: string) =>
    new CruzarSaldo(e.comunes()).ejecutar(e.operador, { cobroId, cargoId, monto: '50.00', motivo: 'Pidió cruzar' });

  it('numera y audita el documento de cruce y aplica con él', async () => {
    const [recibo, factura] = [e.recibo({ esDeControl: true }), e.factura()];
    await cruzar(recibo.id, factura.id);
    expect(e.cruces.lista).toHaveLength(1);
    expect(e.saldos.aplicaciones[0]!.cruceId).toBe(e.cruces.lista[0]!.id);
    expect(e.auditoria.acciones()).toEqual(['cuentas-por-cobrar.cruces:crear']);
  });

  it('entre la misma clase no hace falta', async () => {
    await expect(cruzar(e.recibo().id, e.factura().id)).rejects.toMatchObject({ codigo: 'cruce_innecesario' });
  });
});

describe('la fecha al aplicar o cruzar no es anterior al día en que el dinero quedó libre', () => {
  const LIBRE = '2026-03-15';
  const rechazo = {
    codigo: 'fecha_de_aplicacion_invalida',
    message: `Ese dinero quedó libre el ${LIBRE}. Use esa fecha o una posterior.`,
  };

  it('al aplicar, ese mismo día sí se acepta', async () => {
    const [recibo, factura] = [e.recibo(), e.factura()];
    e.saldoLibreDesde = LIBRE;
    const con = (fecha: string) =>
      new AplicarSaldoAFavor(e.comunes()).ejecutar(e.operador, {
        ...{ cobroId: recibo.id, fecha, aplicaciones: [{ cargoId: factura.id, monto: '50.00' }] },
      });
    await expect(con('2026-03-14')).rejects.toMatchObject(rechazo);
    await con(LIBRE);
    expect(e.saldos.aplicaciones).toHaveLength(1);
  });

  it('al cruzar', async () => {
    const [recibo, factura] = [e.recibo({ esDeControl: true }), e.factura()];
    e.saldoLibreDesde = LIBRE;
    const cruzar = new CruzarSaldo(e.comunes()).ejecutar(e.operador, {
      ...{ cobroId: recibo.id, cargoId: factura.id, monto: '50.00', motivo: 'Pidió cruzar', fecha: '2026-03-14' },
    });
    await expect(cruzar).rejects.toMatchObject(rechazo);
  });
});

describe('quitar una aplicación', () => {
  const quitar = (aplicacionId: string) =>
    new QuitarAplicacionDeCobro(e.comunes()).ejecutar(e.operador, { aplicacionId, motivo: 'Error al aplicar' });

  it('deja sin vigencia, audita, anula su cruce y suelta el cargo', async () => {
    const [recibo, factura] = [e.recibo({ esDeControl: true }), e.factura()];
    await new CruzarSaldo(e.comunes()).ejecutar(e.operador, {
      cobroId: recibo.id,
      cargoId: factura.id,
      monto: '50.00',
      motivo: 'Cruce',
    });
    await quitar(e.saldos.aplicaciones[0]!.id);
    expect(e.saldos.aplicaciones[0]!.vigente).toBe(false);
    expect(e.cruces.lista[0]!.estado).toBe('anulado');
    expect(e.auditoria.acciones()).toContain('cuentas-por-cobrar.aplicaciones:quitar');
    expect(e.auditoria.acciones()).toContain('cuentas-por-cobrar.cruces:anular');
    expect(e.libro.ordenes.at(-1)).toEqual({ documentoId: factura.documentoId, procesado: false });
    await expect(quitar(e.saldos.aplicaciones[0]!.id)).rejects.toMatchObject({ codigo: 'aplicacion_no_vigente' });
  });
});

describe('saldo reabierto', () => {
  it('aplicar y cruzar se rechazan antes del día en que el monto cabe', async () => {
    e.cabida.reabiertoEl = '9999-01-01';
    await expect(aplicar(e.recibo().id, e.factura().id)).rejects.toMatchObject({
      codigo: 'fecha_de_aplicacion_invalida',
    });
    expect(e.saldos.aplicaciones).toEqual([]);
  });
});
