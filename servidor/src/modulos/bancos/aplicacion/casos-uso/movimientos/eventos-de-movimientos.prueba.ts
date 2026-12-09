import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CONCEPTO_DE_CREDITO,
  CONCEPTO_DE_DEBITO,
  CONCEPTO_DE_INTERESES,
  CONCEPTO_GENERAL,
} from '../../../pruebas/conceptos-de-prueba.js';
import { CUENTA, armarEntorno, nota, operador } from './soporte-de-pruebas-de-movimientos.js';

let casos: ReturnType<typeof armarEntorno>;

const ORIGEN = { modulo: 'cuentas-por-pagar', documentoId: '00000000-0000-4000-8000-0000000000bb' };

beforeEach(() => {
  casos = armarEntorno({ permiteSobregiro: true, cuentasPorPagar: true });
});

/** Los datos del último evento publicado con ese nombre. */
function ultimo(nombre: string) {
  const eventos = casos.publicador.publicados.filter((evento) => evento.nombre === nombre);
  return eventos[eventos.length - 1]?.datos as Record<string, unknown>;
}

describe('bancos.movimiento_registrado', () => {
  it('publica la nota sin origen con su concepto, la clave de sistema y la actividad de flujo', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ tipo: 'debito', conceptoId: CONCEPTO_DE_DEBITO }));

    expect(casos.publicador.nombres()).toEqual(['bancos.movimiento_registrado']);
    expect(ultimo('bancos.movimiento_registrado')).toMatchObject({
      empresaId: operador.empresaId,
      movimientoId: creada.id,
      cuentaBancariaId: CUENTA,
      tipo: 'debito',
      fecha: '2026-01-15',
      montoCentavos: 10000,
      marcadoParaCuentasPorPagar: false,
      interesBrutoCentavos: null,
      isrRetenidoCentavos: null,
      conceptos: [
        { conceptoId: CONCEPTO_DE_DEBITO, claveDeSistema: null, actividadDeFlujo: 'operacion', montoCentavos: 10000 },
      ],
    });
  });

  it('en intereses trae el bruto y el ISR en centavos, y el monto neto', async () => {
    await casos.crear.ejecutar(
      operador,
      nota({ conceptoId: CONCEPTO_DE_INTERESES, monto: '90.00', interesBruto: '100.00', isrRetenido: '10.00' }),
    );

    expect(ultimo('bancos.movimiento_registrado')).toMatchObject({
      montoCentavos: 9000,
      interesBrutoCentavos: 10000,
      isrRetenidoCentavos: 1000,
    });
  });

  it('una nota marcada para Cuentas por pagar lo dice y lleva la clave de sistema', async () => {
    await casos.crear.ejecutar(
      operador,
      nota({ tipo: 'debito', conceptoId: undefined, marcarParaCuentasPorPagar: true }),
    );

    expect(ultimo('bancos.movimiento_registrado')).toMatchObject({
      marcadoParaCuentasPorPagar: true,
      conceptos: [{ claveDeSistema: 'pago_a_proveedor' }],
    });
  });

  it('no publica lo que tiene origen en otro módulo', async () => {
    await casos.crear.ejecutar(
      operador,
      nota({
        tipo: 'debito',
        origen: ORIGEN,
        conceptos: [{ claveDeSistema: 'pago_a_proveedor', montoCentavos: 10000 }],
        conceptoId: undefined,
      }),
    );

    expect(casos.publicador.publicados).toEqual([]);
  });

  it('no publica el saldo inicial', async () => {
    await casos.crear.ejecutar(operador, nota({ saldoInicial: true, conceptoId: undefined }));

    expect(casos.publicador.publicados).toEqual([]);
  });
});

describe('bancos.movimiento_anulado', () => {
  it('con inverso lleva la fecha del inverso, la original, el inverso y el motivo', async () => {
    const creada = await casos.crear.ejecutar(operador, nota());

    await casos.anular.ejecutar(operador, { movimientoId: creada.id, motivo: 'Error de captura', fecha: '2026-02-03' });

    const inverso = await casos.registros.buscarInversoDe(Identificador.desde(creada.id));
    expect(ultimo('bancos.movimiento_anulado')).toMatchObject({
      movimientoId: creada.id,
      forma: 'con_inverso',
      fecha: '2026-02-03',
      fechaOriginal: '2026-01-15',
      montoCentavos: 10000,
      inversoId: inverso?.id.valor,
      motivo: 'Error de captura',
    });
  });

  it('no publica la anulación de lo que es de otro módulo', async () => {
    const creada = await casos.crear.ejecutar(
      operador,
      nota({
        tipo: 'debito',
        origen: ORIGEN,
        conceptos: [{ claveDeSistema: 'pago_a_proveedor', montoCentavos: 10000 }],
        conceptoId: undefined,
      }),
    );
    await casos.anular.ejecutar(operador, { movimientoId: creada.id, motivo: 'Lo pide su módulo', pedidoPor: ORIGEN });

    expect(casos.publicador.publicados).toEqual([]);
  });
});

describe('bancos.movimiento_eliminado', () => {
  it('lleva la fecha original, el monto y el motivo', async () => {
    const creada = await casos.crear.ejecutar(operador, nota());

    await casos.eliminar.ejecutar(operador, { movimientoId: creada.id, motivo: 'Duplicada' });

    expect(ultimo('bancos.movimiento_eliminado')).toMatchObject({
      movimientoId: creada.id,
      fechaOriginal: '2026-01-15',
      montoCentavos: 10000,
      causa: 'eliminacion',
      transferenciaId: null,
      motivo: 'Duplicada',
    });
  });
});

describe('bancos.movimiento_corregido', () => {
  it('trae cómo estaba y cómo quedó', async () => {
    const creada = await casos.crear.ejecutar(operador, nota());

    await casos.actualizar.ejecutar(operador, {
      movimientoId: creada.id,
      solicitud: nota({ monto: '150.00', fecha: '2026-01-20' }),
      esSaldoInicial: false,
    });

    expect(ultimo('bancos.movimiento_corregido')).toMatchObject({
      movimientoId: creada.id,
      antes: { montoCentavos: 10000, fecha: '2026-01-15' },
      despues: { montoCentavos: 15000, fecha: '2026-01-20' },
    });
  });
});

describe('bancos.movimiento_reclasificado', () => {
  it('trae los conceptos de antes y de después, con la fecha de hoy', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ conceptoId: CONCEPTO_GENERAL }));

    await casos.reclasificar.ejecutar(operador, { movimientoIds: [creada.id], conceptoId: CONCEPTO_DE_CREDITO });

    expect(ultimo('bancos.movimiento_reclasificado')).toMatchObject({
      movimientoId: creada.id,
      fecha: '2026-09-29',
      fechaOriginal: '2026-01-15',
      conceptosAntes: [{ conceptoId: CONCEPTO_GENERAL, montoCentavos: 10000 }],
      conceptosDespues: [{ conceptoId: CONCEPTO_DE_CREDITO, montoCentavos: 10000 }],
    });
  });

  it('de un movimiento ya revertido lo avisa con revertido', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ conceptoId: CONCEPTO_GENERAL }));
    await casos.anular.ejecutar(operador, { movimientoId: creada.id, motivo: 'Error', fecha: '2026-02-03' });

    await casos.reclasificar.ejecutar(operador, { movimientoIds: [creada.id], conceptoId: CONCEPTO_DE_CREDITO });

    expect(ultimo('bancos.movimiento_reclasificado')).toMatchObject({ movimientoId: creada.id, revertido: true });
  });

  it('no publica si el concepto no cambió', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ conceptoId: CONCEPTO_GENERAL }));
    casos.publicador.publicados.length = 0;

    await casos.reclasificar.ejecutar(operador, { movimientoIds: [creada.id], conceptoId: CONCEPTO_GENERAL });

    expect(casos.publicador.publicados).toEqual([]);
  });

  it('marcar una nota para Cuentas por pagar publica el cambio al concepto de pago', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ tipo: 'debito', conceptoId: CONCEPTO_DE_DEBITO }));
    casos.publicador.publicados.length = 0;

    const marcada = await casos.marcar.ejecutar(operador, creada.id);

    expect(casos.publicador.nombres()).toEqual(['bancos.movimiento_reclasificado']);
    expect(ultimo('bancos.movimiento_reclasificado')).toMatchObject({
      movimientoId: creada.id,
      fecha: '2026-09-29',
      conceptosAntes: [{ conceptoId: CONCEPTO_DE_DEBITO, claveDeSistema: null, montoCentavos: 10000 }],
      conceptosDespues: [{ conceptoId: marcada.conceptoId, claveDeSistema: 'pago_a_proveedor', montoCentavos: 10000 }],
    });
  });

  it('desmarcar una nota publica el cambio de vuelta al concepto elegido', async () => {
    const creada = await casos.crear.ejecutar(
      operador,
      nota({ tipo: 'debito', conceptoId: undefined, marcarParaCuentasPorPagar: true }),
    );
    casos.publicador.publicados.length = 0;

    await casos.desmarcar.ejecutar(operador, {
      movimientoId: creada.id,
      motivo: 'Era de otro proveedor',
      conceptoId: CONCEPTO_GENERAL,
    });

    expect(casos.publicador.nombres()).toEqual(['bancos.movimiento_reclasificado']);
    expect(ultimo('bancos.movimiento_reclasificado')).toMatchObject({
      movimientoId: creada.id,
      fecha: '2026-09-29',
      conceptosAntes: [{ claveDeSistema: 'pago_a_proveedor', montoCentavos: 10000 }],
      conceptosDespues: [{ conceptoId: CONCEPTO_GENERAL, montoCentavos: 10000 }],
    });
  });
});
