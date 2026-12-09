import { beforeEach, describe, expect, it } from 'vitest';
import { PeriodoContableCerrado } from '../../../dominio/errores-de-partida.js';
import { armarEscenarioDeHechos, eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;
let banco2Id: string;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  const banco2 = await e.crearDetalle({ codigo: '1.8', nombre: 'Banco dos' });
  banco2Id = banco2.id;
  const pagosPorAplicar = await e.crearDetalle({ codigo: '1.9', nombre: 'Pagos por aplicar' });
  e.enlaces.enlazar('cuenta_bancaria', e.banco.id, 'banco-1');
  e.enlaces.enlazar('cuenta_bancaria', banco2Id, 'banco-2');
  e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.gasto.id, 'concepto-1');
  e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.reversa.id, 'concepto-2');
  e.enlaces.enlazar('pagos_por_aplicar', pagosPorAplicar.id);
});

const concepto = (montoCentavos: number, conceptoId = 'concepto-1') => ({
  conceptoId,
  claveDeSistema: null,
  actividadDeFlujo: 'operacion',
  montoCentavos,
});

const nota = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  movimientoId: 'mov-1',
  cuentaBancariaId: 'banco-1',
  tipo: 'debito',
  fecha: '2026-03-10',
  montoCentavos: 10_000,
  conceptos: [concepto(10_000)],
  marcadoParaCuentasPorPagar: false,
  interesBrutoCentavos: null,
  isrRetenidoCentavos: null,
  beneficiario: null,
  numero: 5,
  chequeId: null,
  transferenciaId: null,
  ...cambios,
});

const registrada = (cambios?: Record<string, unknown>) =>
  eventoRegistrado('bancos.movimiento_registrado', nota(cambios));
const anulada = (forma: string, fecha: string) =>
  eventoRegistrado('bancos.movimiento_anulado', { movimientoId: 'mov-1', forma, fecha, fechaOriginal: '2026-03-10' });

describe('movimientos de Bancos', () => {
  it('una nota de débito queda como partida del banco contra su concepto, con el auxiliar de la cuenta', async () => {
    const evento = registrada();

    await e.avisar(evento);

    const [partida] = e.partidasAutomaticas();
    expect(partida!.instantanea()).toMatchObject({
      origenModulo: 'bancos.movimientos',
      origenDocumentoId: 'mov-1',
      glosa: 'Nota de débito 5',
      total: 10_000,
    });
    expect(partida!.lineas.map((l) => [l.cuentaId, l.debe, l.haber, l.cuentaBancariaId])).toEqual([
      [e.banco.id, 0, 10_000, 'banco-1'],
      [e.cuentasDeHechos.gasto.id, 10_000, 0, null],
    ]);
    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'contabilizado' });
  });

  it('sin el enlace del concepto queda con error y la operación sigue', async () => {
    e.enlaces.quitar('concepto_bancario', 'concepto-1');
    const evento = registrada();

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });
  });

  it('anular sin inverso con el mes abierto anula la partida', async () => {
    await e.avisar(registrada());
    const [original] = e.partidasAutomaticas();

    await e.avisar(anulada('sin_inverso', '2026-03-20'));

    expect(original!.estado).toBe('anulada');
  });

  it('anular sin inverso con el mes cerrado es veto', async () => {
    await e.avisar(registrada());
    e.periodos.poner(2026, 3, 'cerrado');

    await expect(e.avisar(anulada('sin_inverso', '2026-04-02'))).rejects.toBeInstanceOf(PeriodoContableCerrado);

    expect(e.partidasAutomaticas()[0]!.estado).toBe('contabilizada');
  });

  it('anular con inverso con el mes cerrado reversa en el primer día abierto', async () => {
    await e.avisar(registrada());
    e.periodos.poner(2026, 3, 'cerrado');

    await e.avisar(anulada('con_inverso', '2026-04-02'));

    const reversa = e.partidasAutomaticas().find((p) => p.instantanea().reversaDeId !== null)!;
    expect(reversa.instantanea()).toMatchObject({ fecha: '2026-04-02', total: 10_000 });
    expect(reversa.lineas.map((l) => [l.debe, l.haber])).toEqual([
      [10_000, 0],
      [0, 10_000],
    ]);
  });

  it('eliminar la nota cancela su partida', async () => {
    await e.avisar(registrada());
    const [original] = e.partidasAutomaticas();

    await e.avisar(
      eventoRegistrado('bancos.movimiento_eliminado', {
        movimientoId: 'mov-1',
        causa: 'eliminacion',
        transferenciaId: null,
        fechaOriginal: '2026-03-10',
      }),
    );

    expect(original!.estado).toBe('anulada');
  });
});

describe('corregir una nota', () => {
  const corregida = (despues: Record<string, unknown>) =>
    eventoRegistrado('bancos.movimiento_corregido', { empresaId: 'e', movimientoId: 'mov-1', antes: nota(), despues });

  it('con el mes abierto anula la partida vieja y arma la nueva con el monto y la fecha nuevos', async () => {
    await e.avisar(registrada());
    const [original] = e.partidasAutomaticas();

    await e.avisar(corregida(nota({ montoCentavos: 12_000, conceptos: [concepto(12_000)], fecha: '2026-03-15' })));

    expect(original!.estado).toBe('anulada');
    const nueva = e.partidasAutomaticas().find((p) => p.estado === 'contabilizada')!;
    expect(nueva.instantanea()).toMatchObject({ total: 12_000, fecha: '2026-03-15' });
  });

  it('con el mes cerrado reversa la vieja (sin veto) y arma la nueva', async () => {
    await e.avisar(registrada());
    e.periodos.poner(2026, 3, 'cerrado');

    await e.avisar(corregida(nota({ montoCentavos: 12_000, conceptos: [concepto(12_000)] })));

    const partidas = e.partidasAutomaticas();
    expect(partidas.filter((p) => p.instantanea().reversaDeId !== null)).toHaveLength(1);
    expect(partidas).toHaveLength(3);
    expect(partidas[2]!.instantanea()).toMatchObject({
      total: 12_000,
      fecha: '2026-04-01',
      fechaDelHecho: '2026-03-10',
    });
  });

  it('si solo cambió algo que no es contable no hace nada', async () => {
    await e.avisar(registrada());
    const evento = corregida(nota({ beneficiario: 'Otro' }));

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'sin_partida' });
    expect(e.partidasAutomaticas()).toHaveLength(1);
  });
});

describe('reclasificar', () => {
  const reclasificada = (cambios: Record<string, unknown>) =>
    eventoRegistrado('bancos.movimiento_reclasificado', {
      empresaId: 'e',
      movimientoId: 'mov-1',
      cuentaBancariaId: 'banco-1',
      tipo: 'debito',
      fecha: '2026-03-20',
      fechaOriginal: '2026-03-10',
      montoCentavos: 10_000,
      conceptosAntes: [concepto(10_000)],
      conceptosDespues: [concepto(10_000, 'concepto-2')],
      marcadoAntes: false,
      marcadoDespues: false,
      revertido: false,
      ...cambios,
    });

  it('pasar a un concepto de otra cuenta arma la partida de reclasificación de hoy', async () => {
    await e.avisar(registrada());

    await e.avisar(reclasificada({}));

    const reclasificacion = e.partidasAutomaticas()[1]!;
    expect(reclasificacion.instantanea()).toMatchObject({ fecha: '2026-03-20', total: 10_000 });
    expect(reclasificacion.lineas.map((l) => [l.cuentaId, l.debe, l.haber])).toEqual([
      [e.cuentasDeHechos.gasto.id, 0, 10_000],
      [e.cuentasDeHechos.reversa.id, 10_000, 0],
    ]);
  });

  it('si llega antes de que el alta tenga partida, espera y al reprocesar termina en la cuenta nueva', async () => {
    e.enlaces.quitar('concepto_bancario', 'concepto-1');
    await e.avisar(registrada());
    const evento = reclasificada({});

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'alta_por_contabilizar' });
    e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.gasto.id, 'concepto-1');
    await e.reprocesar();
    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'contabilizado' });
    expect(e.partidasAutomaticas()).toHaveLength(2);
  });

  it('si los dos conceptos van a la misma cuenta no hay partida', async () => {
    e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.gasto.id, 'concepto-2');
    await e.avisar(registrada());
    const evento = reclasificada({});

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'sin_partida' });
    expect(e.partidasAutomaticas()).toHaveLength(1);
  });

  it('reclasificar un movimiento ya revertido no contabiliza nada', async () => {
    await e.avisar(registrada());
    await e.avisar(anulada('con_inverso', '2026-03-12'));
    const antes = e.partidasAutomaticas().length;
    const evento = reclasificada({ revertido: true });

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'sin_partida' });
    expect(e.partidasAutomaticas()).toHaveLength(antes);
  });

  it('reclasificar un cheque anulado sin inverso (revertido=false) no contabiliza nada', async () => {
    await e.avisar(registrada());
    await e.avisar(anulada('sin_inverso', '2026-03-12'));
    const antes = e.partidasAutomaticas().length;
    const evento = reclasificada({});

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'sin_partida' });
    expect(e.partidasAutomaticas()).toHaveLength(antes);
  });

  it('reclasificar un movimiento anterior al inicio de la contabilidad (sin partida) no contabiliza nada', async () => {
    const registro = registrada({ fecha: '2025-12-20' });
    await e.avisar(registro);
    const evento = reclasificada({ fechaOriginal: '2025-12-20' });

    await e.avisar(evento);

    expect(e.hechos.de(registro.id)).toMatchObject({ estado: 'anterior_al_inicio' });
    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'sin_partida' });
    expect(e.partidasAutomaticas()).toHaveLength(0);
  });

  it('anular después reversa también la reclasificación', async () => {
    await e.avisar(registrada());
    await e.avisar(reclasificada({}));

    await e.avisar(anulada('sin_inverso', '2026-03-25'));

    expect(e.partidasAutomaticas().every((p) => p.estado === 'anulada')).toBe(true);
  });
});

describe('transferencias', () => {
  const registradaTransferencia = () =>
    eventoRegistrado('bancos.transferencia_registrada', {
      empresaId: 'e',
      transferenciaId: 'trf-1',
      numero: 1,
      fecha: '2026-03-12',
      montoCentavos: 50_000,
      origen: { cuentaBancariaId: 'banco-1', movimientoId: 'm1', concepto: concepto(50_000) },
      destino: { cuentaBancariaId: 'banco-2', movimientoId: 'm2', concepto: concepto(50_000) },
    });
  const eliminadaNota = (movimientoId: string) =>
    eventoRegistrado('bancos.movimiento_eliminado', {
      movimientoId,
      causa: 'transferencia_eliminada',
      transferenciaId: 'trf-1',
      fechaOriginal: '2026-03-12',
    });

  it('una transferencia mueve el dinero de una cuenta a la otra', async () => {
    await e.avisar(registradaTransferencia());

    const [partida] = e.partidasAutomaticas();
    expect(partida!.lineas.map((l) => [l.cuentaId, l.debe, l.haber])).toEqual([
      [banco2Id, 50_000, 0],
      [e.banco.id, 0, 50_000],
    ]);
  });

  it('eliminarla avisa por cada nota: la primera cancela la partida y la segunda ya no encuentra nada', async () => {
    await e.avisar(registradaTransferencia());
    const segunda = eliminadaNota('m2');

    await e.avisar(eliminadaNota('m1'), segunda);

    expect(e.partidasAutomaticas()[0]!.estado).toBe('anulada');
    expect(e.hechos.de(segunda.id)).toMatchObject({ estado: 'sin_partida' });
  });
});
