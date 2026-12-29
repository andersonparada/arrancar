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
    recibidoPor: 'Distribuidora Quiroa',
    ...cambios,
  });

const directoEnEfectivo = () => e.recibo({ forma: 'directo', medio: 'efectivo', movimientoId: null });
const enEfectivo = { medio: 'efectivo', cuentaBancariaId: undefined } as const;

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

  it('sin Bancos queda registrada sin movimiento, con su medio y su referencia', async () => {
    e.bancosActivo = false;
    const devolucion = await devolver({
      medio: 'transferencia',
      cuentaBancariaId: undefined,
      referencia: 'TR-9',
      origenes: [{ cobroId: e.recibo().id, monto: '10.00' }],
    });
    expect(devolucion).toMatchObject({ movimientoId: null, medio: 'transferencia', referencia: 'TR-9' });
    expect(e.banco.notas).toEqual([]);
    expect(e.publicador.publicados[0]!.datos).toMatchObject({ medio: 'transferencia', referencia: 'TR-9' });
  });

  it('con Bancos puede salir por cheque, y anularla anula el cheque', async () => {
    const devolucion = await devolver({
      medio: 'cheque',
      cuentaBancariaId: undefined,
      chequeraId: crypto.randomUUID(),
      origenes: [{ cobroId: e.recibo().id, monto: '10.00' }],
    });
    expect(e.banco.cheques).toEqual([expect.objectContaining({ montoCentavos: 1000, noNegociable: true })]);
    expect(e.banco.notas).toEqual([]);
    await new AnularDevolucion(e.deDevolver()).ejecutar(e.operador, { id: devolucion.id, motivo: 'No se entregó' });
    expect(e.banco.anulados).toEqual([devolucion.movimientoId]);
  });

  it('exige quién recibe y no descarta datos que el medio no usa', async () => {
    const origenes = [{ cobroId: e.recibo().id, monto: '1.00' }];
    await expect(devolver({ origenes, recibidoPor: ' ' })).rejects.toMatchObject({
      codigo: 'recibido_por_obligatorio',
    });
    await expect(devolver({ origenes, chequeraId: crypto.randomUUID() })).rejects.toMatchObject({
      codigo: 'medio_de_devolucion_invalido',
    });
    e.bancosActivo = false;
    const sinReferencia = { origenes, medio: 'tarjeta', cuentaBancariaId: undefined } as const;
    await expect(devolver(sinReferencia)).rejects.toMatchObject({ codigo: 'medio_de_devolucion_invalido' });
  });

  it('con Bancos, el efectivo solo sale de un recibo directo en efectivo sin depositar', async () => {
    e.autorizacionDeOtraPersona = true;
    const autorizada = { ...enEfectivo, autorizacionId: crypto.randomUUID() };
    const origenes = [{ cobroId: directoEnEfectivo().id, monto: '5.00' }];
    await expect(devolver({ ...autorizada, origenes })).resolves.toMatchObject({ medio: 'efectivo' });
    const depositado = e.recibo({ forma: 'directo', medio: 'efectivo', depositoDeEfectivoId: crypto.randomUUID() });
    for (const recibo of [depositado, e.recibo()]) {
      const otros = [{ cobroId: recibo.id, monto: '5.00' }];
      await expect(devolver({ ...autorizada, origenes: otros })).rejects.toMatchObject({
        codigo: 'medio_de_devolucion_invalido',
      });
    }
  });

  it('con la caja encendida, el efectivo que saldría de ella se rechaza', async () => {
    Object.assign(e, { bancosActivo: false, cajaEncendida: true, autorizacionDeOtraPersona: true });
    await expect(
      devolver({ ...enEfectivo, origenes: [{ cobroId: e.recibo().id, monto: '5.00' }] }),
    ).rejects.toMatchObject({ codigo: 'devolucion_en_efectivo_requiere_turno' });
    const origenes = [{ cobroId: directoEnEfectivo().id, monto: '5.00' }];
    const autorizacionId = crypto.randomUUID();
    await expect(devolver({ ...enEfectivo, origenes, autorizacionId })).resolves.toMatchObject({ estado: 'vigente' });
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

  it('el saldo de una devolución fuera de plazo pide su permiso y otra persona', async () => {
    const nota = e.documentos.sembrar({ clienteId: e.cliente, clase: 'abono', totalCentavos: 3000 });
    e.abonosPorRegularizar.add(nota.id);
    const origenes = [{ abonoId: nota.id, monto: '30.00' }];
    await expect(devolver({ origenes })).rejects.toMatchObject({ codigo: 'dinero_fuera_de_plazo_sin_permiso' });
    e.permisos = ['cuentas-por-cobrar.ventas.devolver-dinero-fuera-de-plazo'];
    await expect(devolver({ origenes })).rejects.toMatchObject({ codigo: 'devolucion_directa_sin_segunda_persona' });
    e.autorizacionDeOtraPersona = true;
    await expect(devolver({ origenes, autorizacionId: crypto.randomUUID() })).resolves.toMatchObject({
      estado: 'vigente',
    });
  });

  it('el saldo de una nota con la devolución sin terminar no sale', async () => {
    const nota = e.documentos.sembrar({ clienteId: e.cliente, clase: 'abono', totalCentavos: 3000 });
    e.abonosDeNotaPorCompletar.add(nota.id);
    await expect(devolver({ origenes: [{ abonoId: nota.id, monto: '30.00' }] })).rejects.toMatchObject({
      codigo: 'nota_por_completar',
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

describe('el dueño devuelve sin otra persona (CXC-DG §8)', () => {
  const deUnDirecto = () => [{ cobroId: directoEnEfectivo().id, monto: '5.00' }];

  it('con su autorización queda marcada como suya, con la copia del cliente y quién entregó', async () => {
    e.esDueno = true;
    const origenes = deUnDirecto();
    const autorizacionId = crypto.randomUUID();
    const hecha = await devolver({ ...enEfectivo, origenes, autorizacionId, entregadoPor: 'Luis' });
    expect(hecha).toMatchObject({ laHizoElDueno: true, entregadoPor: 'Luis', hojaArchivadaEn: null });
  });

  it('sin autorización se le pide la suya; con otra fecha, no puede solo y se dice por qué', async () => {
    e.esDueno = true;
    const origenes = deUnDirecto();
    const viejo = e.recibo({ forma: 'directo', medio: 'efectivo', movimientoId: null, fecha: '2026-01-01' });
    origenes[0] = { cobroId: viejo.id, monto: '5.00' };
    await expect(devolver({ ...enEfectivo, origenes })).rejects.toMatchObject({
      detalles: { puedeElDueno: true },
    });
    await expect(devolver({ ...enEfectivo, origenes, fecha: '2026-01-02' })).rejects.toMatchObject({
      detalles: { avisoDelDueno: expect.stringContaining('fecha de hoy') },
    });
    const conLaSuya = { ...enEfectivo, origenes, fecha: '2026-01-02', autorizacionId: crypto.randomUUID() };
    await expect(devolver(conLaSuya)).rejects.toMatchObject({ codigo: 'dueno_solo_con_fecha_de_hoy' });
  });

  it('quien no es dueño sigue necesitando a otra persona', async () => {
    const origenes = deUnDirecto();
    await expect(devolver({ ...enEfectivo, origenes, autorizacionId: crypto.randomUUID() })).rejects.toMatchObject({
      codigo: 'devolucion_directa_sin_segunda_persona',
    });
  });
});

describe('anular una devolución', () => {
  it('no anula una en efectivo si el resto del recibo se depositó después', async () => {
    e.autorizacionDeOtraPersona = true;
    const origenes = [{ cobroId: directoEnEfectivo().id, monto: '5.00' }];
    const { id } = await devolver({ ...enEfectivo, origenes, autorizacionId: crypto.randomUUID() });
    e.devoluciones.depositadosDespues.add(id);
    const anular = new AnularDevolucion(e.deDevolver()).ejecutar(e.operador, { id, motivo: 'Error' });
    await expect(anular).rejects.toMatchObject({ codigo: 'devolucion_de_recibo_depositado' });
  });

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

describe('fecha de la devolución (CXC-7)', () => {
  it('no puede ser anterior al día en que se quitó una aplicación o se anuló otra devolución', async () => {
    const recibo = e.recibo();
    e.saldoLibreDesde = '2026-03-18';
    const origenes = [{ cobroId: recibo.id, monto: '1.00' }];
    await expect(devolver({ origenes, fecha: '2026-03-17' })).rejects.toMatchObject({
      codigo: 'fecha_de_aplicacion_invalida',
    });
    await expect(devolver({ origenes, fecha: '2026-03-18' })).resolves.toMatchObject({ monto: '1.00' });
  });
});
