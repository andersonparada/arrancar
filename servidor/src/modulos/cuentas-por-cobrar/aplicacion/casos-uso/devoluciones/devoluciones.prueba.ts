import { beforeEach, describe, expect, it } from 'vitest';
import { EscenarioDeSaldos } from '../../../pruebas/escenario-de-saldos.js';
import { AnularDevolucion } from './anular-devolucion.js';
import { RegistrarDevolucion, type PeticionDeDevolucion } from './registrar-devolucion.js';

let e: EscenarioDeSaldos;
beforeEach(() => {
  e = new EscenarioDeSaldos();
});

const devolver = (cambios: Partial<PeticionDeDevolucion>) =>
  new RegistrarDevolucion(e.deDevolver()).ejecutar(e.operador, {
    clienteId: e.cliente,
    motivo: 'Pagó de más',
    origenes: [],
    medio: 'nota_de_debito',
    cuentaBancariaId: crypto.randomUUID(),
    ...cambios,
  });

describe('devolver un saldo a favor', () => {
  it('saca el dinero por Bancos y junta recibos y notas', async () => {
    const recibo = e.recibo();
    const nota = e.documentos.sembrar({ clienteId: e.cliente, clase: 'abono', totalCentavos: 3000 });
    const devolucion = await devolver({
      origenes: [
        { cobroId: recibo.id, monto: '20.00' },
        { abonoId: nota.id, monto: '30.00' },
      ],
    });
    expect(devolucion).toMatchObject({ monto: '50.00', estado: 'vigente' });
    expect(e.banco.notas).toEqual([expect.objectContaining({ montoCentavos: 5000 })]);
    expect(e.publicador.nombres()).toEqual(['cuentas-por-cobrar.devolucion_registrada']);
  });

  it('sin Bancos queda registrada sin movimiento', async () => {
    e.bancosActivo = false;
    const devolucion = await devolver({
      medio: undefined,
      cuentaBancariaId: undefined,
      origenes: [{ cobroId: e.recibo().id, monto: '10.00' }],
    });
    expect(devolucion.movimientoId).toBeNull();
    expect(e.banco.notas).toEqual([]);
  });

  it('no devuelve más de lo libre ni lo de otro cliente', async () => {
    const recibo = e.recibo({ libreCentavos: 100 });
    await expect(devolver({ origenes: [{ cobroId: recibo.id, monto: '2.00' }] })).rejects.toMatchObject({
      codigo: 'saldo_a_favor_insuficiente',
    });
    const ajeno = e.saldos.sembrar();
    await expect(devolver({ origenes: [{ cobroId: ajeno.id, monto: '1.00' }] })).rejects.toMatchObject({
      codigo: 'origen_de_devolucion_invalido',
    });
  });

  it('lo de un cobro directo pide la autorización de otra persona', async () => {
    const origenes = [{ cobroId: e.recibo({ forma: 'directo', medio: 'efectivo' }).id, monto: '5.00' }];
    await expect(devolver({ origenes, autorizacionId: crypto.randomUUID() })).rejects.toMatchObject({
      codigo: 'devolucion_directa_sin_segunda_persona',
    });
    expect(e.banco.notas).toEqual([]);
    e.autorizacionDeOtraPersona = true;
    await expect(devolver({ origenes, autorizacionId: crypto.randomUUID() })).resolves.toMatchObject({
      estado: 'vigente',
    });
  });
});

describe('anular una devolución', () => {
  it('anula en Bancos, audita y no se repite', async () => {
    const { id, movimientoId } = await devolver({ origenes: [{ cobroId: e.recibo().id, monto: '10.00' }] });
    const anular = new AnularDevolucion(e.deDevolver());
    const anulada = await anular.ejecutar(e.operador, { id, motivo: 'No se entregó' });
    expect(anulada.estado).toBe('anulado');
    expect(e.banco.anulados).toEqual([movimientoId]);
    expect(e.auditoria.acciones()).toEqual(['cuentas-por-cobrar.devoluciones:anular']);
    await expect(anular.ejecutar(e.operador, { id, motivo: 'Otra vez' })).rejects.toMatchObject({
      codigo: 'devolucion_ya_anulada',
    });
  });
});
