import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba, RelojFijo } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import { avisoDeDepositoYaSalido, avisoDeDineroYaContado } from '../../../dominio/conteos/papeles-atrasados.js';
import { EscenarioDeDepositos, HOY_DEL_DEPOSITO } from '../../../pruebas/dobles-de-depositos.js';
import { AnularDepositoDeEfectivo } from './anular-deposito-de-efectivo.js';
import { DepositarEfectivo } from './depositar-efectivo.js';
import { ReporteDeEfectivoSinDepositar } from './leer-depositos.js';

const operador = operadorDePrueba();
const CUENTA = crypto.randomUUID();
let e: EscenarioDeDepositos;

beforeEach(() => {
  e = new EscenarioDeDepositos();
});

const depositar = (pedido: Partial<Parameters<DepositarEfectivo['ejecutar']>[1]> & { cobroIds: string[] }) =>
  new DepositarEfectivo(e.dependencias()).ejecutar(operador, {
    cuentaBancariaId: CUENTA,
    montoDepositado: '0.00',
    ...pedido,
  });

describe('depositar efectivo', () => {
  it('liga los recibos a la nota de Bancos, queda auditado y el efectivo deja de estar pendiente', async () => {
    const a = e.depositos.sembrarRecibo({ montoCentavos: 10000 });
    const b = e.depositos.sembrarRecibo({ montoCentavos: 2550 });
    const deposito = await depositar({ cobroIds: [a.id, b.id], montoDepositado: '125.50', referencia: ' B-123 ' });
    expect(deposito).toMatchObject({
      estado: 'vigente',
      totalDeRecibos: '125.50',
      diferencia: '0.00',
      referencia: 'B-123',
    });
    expect(deposito.recibos).toHaveLength(2);
    expect(e.banco.registrados).toMatchObject([
      { cuentaBancariaId: CUENTA, montoCentavos: 12550, fecha: HOY_DEL_DEPOSITO },
    ]);
    expect(e.auditoria.acciones()).toEqual(['cuentas-por-cobrar.depositos-de-efectivo:crear']);
    const pendientes = await new ReporteDeEfectivoSinDepositar({
      guardia: guardiaDePrueba(),
      depositos: e.depositos,
      reloj: new RelojFijo(HOY_DEL_DEPOSITO),
    }).ejecutar(operador);
    expect(pendientes.recibos).toHaveLength(0);
  });

  it('una diferencia exige su motivo y queda registrada', async () => {
    const a = e.depositos.sembrarRecibo({ montoCentavos: 10000 });
    await expect(depositar({ cobroIds: [a.id], montoDepositado: '95.00' })).rejects.toMatchObject({
      codigo: 'diferencia_de_deposito_sin_motivo',
    });
    const deposito = await depositar({
      cobroIds: [a.id],
      montoDepositado: '95.00',
      motivoDeDiferencia: 'Billete falso',
    });
    expect(deposito).toMatchObject({ diferencia: '-5.00', motivoDeDiferencia: 'Billete falso' });
  });

  it('no deposita dos veces el mismo recibo ni uno que no es efectivo directo', async () => {
    const a = e.depositos.sembrarRecibo();
    await depositar({ cobroIds: [a.id], montoDepositado: '100.00' });
    await expect(depositar({ cobroIds: [a.id], montoDepositado: '100.00' })).rejects.toMatchObject({
      codigo: 'recibo_no_depositable',
    });
    const cheque = e.depositos.sembrarRecibo({ medio: 'cheque' });
    await expect(depositar({ cobroIds: [cheque.id], montoDepositado: '100.00' })).rejects.toMatchObject({
      codigo: 'recibo_no_depositable',
    });
  });

  it('rechaza una fecha futura y un monto en cero', async () => {
    const a = e.depositos.sembrarRecibo();
    await expect(depositar({ cobroIds: [a.id], montoDepositado: '100.00', fecha: '2026-12-09' })).rejects.toMatchObject(
      {
        codigo: 'fecha_de_deposito_invalida',
      },
    );
    await expect(depositar({ cobroIds: [a.id], montoDepositado: '0.00' })).rejects.toMatchObject({
      codigo: 'monto_de_cobro_invalido',
    });
  });
});

describe('depositar dinero sin recibo', () => {
  it('acepta ventas de contado sin ningún recibo y guarda lo que había', async () => {
    e.dinero.resto = 40000;
    const deposito = await depositar({ cobroIds: [], montoSinRecibo: '400.00', montoDepositado: '400.00' });
    expect(deposito).toMatchObject({ montoSinRecibo: '400.00', totalDeRecibos: '400.00' });
    expect(deposito).not.toHaveProperty('habiaSinRecibo');
    expect(e.auditoria.entradas.at(-1)?.anterior).toMatchObject({ habiaSinRecibo: '400.00' });
    await expect(
      depositar({ cobroIds: [], montoSinRecibo: '400.01', montoDepositado: '400.01' }),
    ).rejects.toMatchObject({ codigo: 'sin_recibo_sobre_el_tope' });
  });
});

describe('anular un depósito de efectivo', () => {
  const anular = (id: string, motivo = 'Boleta equivocada') =>
    new AnularDepositoDeEfectivo(e.dependencias()).ejecutar(operador, { id, motivo });

  it('anula la nota en Bancos, devuelve los recibos a pendientes y deja rastro', async () => {
    const a = e.depositos.sembrarRecibo();
    const deposito = await depositar({ cobroIds: [a.id], montoDepositado: '100.00' });
    const anulado = await anular(deposito.id);
    expect(anulado).toMatchObject({
      estado: 'anulado',
      motivoDeAnulacion: 'Boleta equivocada',
      fechaDeAnulacion: HOY_DEL_DEPOSITO,
    });
    expect(e.banco.anulados).toMatchObject([{ depositoId: deposito.id, movimientoId: deposito.movimientoId }]);
    expect(e.depositos.recibos.get(a.id)!.depositoDeEfectivoId).toBeNull();
    expect(e.auditoria.acciones()).toEqual([
      'cuentas-por-cobrar.depositos-de-efectivo:crear',
      'cuentas-por-cobrar.depositos-de-efectivo:anular',
    ]);
    await expect(depositar({ cobroIds: [a.id], montoDepositado: '100.00' })).resolves.toBeDefined();
  });

  it('exige motivo, no anula dos veces y no halla depósitos ajenos', async () => {
    const a = e.depositos.sembrarRecibo();
    const deposito = await depositar({ cobroIds: [a.id], montoDepositado: '100.00' });
    await expect(anular(deposito.id, '  ')).rejects.toMatchObject({ codigo: 'dato_de_cobro_faltante' });
    await anular(deposito.id);
    await expect(anular(deposito.id)).rejects.toMatchObject({ codigo: 'deposito_ya_anulado' });
    await expect(anular(crypto.randomUUID())).rejects.toMatchObject({ codigo: 'no_encontrado' });
  });
});

describe('eventos del depósito', () => {
  it('publica uno al depositar, con el faltante como pérdida, y otro al anular', async () => {
    const a = e.depositos.sembrarRecibo({ montoCentavos: 10000 });
    const pedido = { cobroIds: [a.id], montoDepositado: '95.00', motivoDeDiferencia: 'Billete falso' };
    const deposito = await depositar(pedido);
    expect(e.publicador.publicados).toHaveLength(1);
    const datos = {
      ...{ depositoId: deposito.id, cuentaBancariaId: CUENTA, movimientoId: deposito.movimientoId },
      ...{ totalCentavos: 10000, montoDepositadoCentavos: 9500, faltanteCentavos: 500, sobranteCentavos: 0 },
      ...{ destinoDelFaltante: 'perdida', cobroIds: [a.id] },
    };
    expect(e.publicador.publicados[0]).toMatchObject({
      nombre: 'cuentas-por-cobrar.deposito_de_efectivo_registrado',
      datos,
    });
    await new AnularDepositoDeEfectivo(e.dependencias()).ejecutar(operador, { id: deposito.id, motivo: 'Error' });
    expect(e.publicador.publicados[1]).toMatchObject({
      nombre: 'cuentas-por-cobrar.deposito_de_efectivo_anulado',
      datos: { ...datos, fechaDeAnulacion: HOY_DEL_DEPOSITO, anulacionEnBancos: 'con_inverso' },
    });
  });
});

describe('un faltante ajustado después del depósito', () => {
  it('rechaza el depósito con fecha anterior; con la misma fecha entra', async () => {
    const recibo = e.depositos.sembrarRecibo({ montoCentavos: 10000, fecha: '2026-03-01' });
    const pedido = { cobroIds: [recibo.id], montoDepositado: '100.00' };
    e.ajustesDeConteo.vigentes = [{ tipo: 'faltante', fecha: HOY_DEL_DEPOSITO }];
    await expect(depositar({ ...pedido, fecha: '2026-03-02' })).rejects.toMatchObject({
      codigo: 'deposito_antes_de_un_faltante',
    });
    expect(await depositar(pedido)).toMatchObject({ estado: 'vigente' });
  });
});

describe('anular un depósito de antes de un conteo ajustado', () => {
  it('nunca se rechaza y avisa', async () => {
    const recibo = e.depositos.sembrarRecibo({ montoCentavos: 10000 });
    const { id } = await depositar({ cobroIds: [recibo.id], montoDepositado: '100.00' });
    e.ajustesDeConteo.vigentes = [{ tipo: 'faltante', fecha: HOY_DEL_DEPOSITO }];
    const anulado = await new AnularDepositoDeEfectivo(e.dependencias()).ejecutar(operador, { id, motivo: 'No fue' });
    expect(anulado).toMatchObject({ estado: 'anulado', avisos: [avisoDeDineroYaContado(HOY_DEL_DEPOSITO)] });
  });
});

describe('un depósito atrasado después de un saldo inicial', () => {
  it('entra con el aviso del depósito; uno del día del conteo, sin él', async () => {
    const recibo = e.depositos.sembrarRecibo({ montoCentavos: 10000, fecha: '2026-03-01' });
    const otro = e.depositos.sembrarRecibo({ montoCentavos: 5000, fecha: '2026-03-01' });
    e.ajustesDeConteo.vigentes = [{ tipo: 'saldo_inicial', fecha: HOY_DEL_DEPOSITO }];

    const atrasado = await depositar({ cobroIds: [recibo.id], montoDepositado: '100.00', fecha: '2026-03-02' });
    const delDia = await depositar({ cobroIds: [otro.id], montoDepositado: '50.00' });

    expect(atrasado).toMatchObject({ avisos: [avisoDeDepositoYaSalido(HOY_DEL_DEPOSITO)] });
    expect(delDia).toMatchObject({ avisos: [] });
  });
});

describe('un depósito anotado después del ajuste y corregido', () => {
  it('anularlo no avisa: el ajuste no lo tomó en cuenta', async () => {
    const recibo = e.depositos.sembrarRecibo({ montoCentavos: 10000, fecha: '2026-03-01' });
    const creadoEn = new Date('2000-01-01');
    e.ajustesDeConteo.vigentes = [{ tipo: 'saldo_inicial', fecha: HOY_DEL_DEPOSITO, creadoEn }];
    const { id } = await depositar({ cobroIds: [recibo.id], montoDepositado: '100.00', fecha: '2026-03-02' });

    const anulado = await new AnularDepositoDeEfectivo(e.dependencias()).ejecutar(operador, { id, motivo: 'No fue' });

    expect(anulado).toMatchObject({ estado: 'anulado', avisos: [] });
  });
});
