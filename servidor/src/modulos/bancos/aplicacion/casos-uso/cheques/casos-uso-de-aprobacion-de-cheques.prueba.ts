import { beforeEach, describe, expect, it } from 'vitest';
import { NivelesDeAprobacion } from '../../../dominio/aprobaciones/niveles-de-aprobacion.js';
import type { ReglasDeAprobacion } from '../../../dominio/aprobaciones/evaluador-de-aprobacion.js';
import { RequiereAprobacion } from '../../errores-de-aprobaciones.js';
import { CUENTA, armarEntorno, emisionDe, operador } from './soporte-de-pruebas-de-cheques.js';

/** De Q100.00 una persona; de Q500.00 dos. */
const NIVELES = NivelesDeAprobacion.desde([
  { desdeCentavos: 10_000, aprobadores: 1 },
  { desdeCentavos: 50_000, aprobadores: 2 },
]);

const conAprobacion = (cambios: Partial<ReglasDeAprobacion> = {}) =>
  armarEntorno({ reglasDeAprobacion: { cheques: true, niveles: NIVELES, ...cambios } });

let casos: Awaited<ReturnType<typeof armarEntorno>>;

describe('emitir un cheque con la aprobación de cheques apagada', () => {
  beforeEach(async () => {
    casos = await armarEntorno();
  });

  it('se emite directo, sin importar el monto', async () => {
    const movimiento = await casos.emitir.ejecutar(operador, emisionDe(casos.chequeId, { monto: '900.00' }));

    expect(movimiento.monto).toBe('900.00');
    expect(casos.aprobaciones.acumulado.preguntas).toHaveLength(0);
  });
});

describe('emitir un cheque con la aprobación encendida', () => {
  beforeEach(async () => {
    casos = await conAprobacion();
  });

  it('un centavo bajo el primer nivel se emite directo', async () => {
    const movimiento = await casos.emitir.ejecutar(operador, emisionDe(casos.chequeId, { monto: '99.99' }));

    expect(movimiento.monto).toBe('99.99');
  });

  it('en el umbral exacto pide una persona, no crea nada y dice por qué', async () => {
    const intento = casos.emitir.ejecutar(operador, emisionDe(casos.chequeId, { monto: '100.00' }));

    await expect(intento).rejects.toBeInstanceOf(RequiereAprobacion);
    await expect(intento).rejects.toMatchObject({
      codigo: 'requiere_aprobacion',
      detalles: { aprobadores: 1, acumulado: '100.00', nivel: 1 },
    });
    expect(await casos.movimientos.saldoDe(CUENTA)).toBe('1000.00');
  });

  it('desde el segundo nivel pide dos personas', async () => {
    await expect(casos.emitir.ejecutar(operador, emisionDe(casos.chequeId, { monto: '500.00' }))).rejects.toMatchObject(
      { detalles: { aprobadores: 2, nivel: 2 } },
    );
  });

  it('partir un pago en cheques menores no esquiva el nivel: lo ya pagado al mismo beneficiario se suma', async () => {
    casos.aprobaciones.acumulado.centavos = 45_000;

    await expect(casos.emitir.ejecutar(operador, emisionDe(casos.chequeId, { monto: '60.00' }))).rejects.toMatchObject({
      detalles: { aprobadores: 2, acumulado: '510.00' },
    });
    expect(casos.aprobaciones.acumulado.preguntas).toEqual([
      { beneficiario: 'Proveedor S.A.', periodo: { desde: '2026-02-01', hasta: '2026-02-01' } },
    ]);
  });

  it('un cheque ya aprobado en una solicitud no vuelve a evaluarse', async () => {
    const movimiento = await casos.emitir.ejecutar(
      operador,
      emisionDe(casos.chequeId, { monto: '900.00', desdeSolicitud: true }),
    );

    expect(movimiento.monto).toBe('900.00');
    expect(casos.aprobaciones.acumulado.preguntas).toHaveLength(0);
  });

  it('lo que emite otro módulo no pasa por la aprobación', async () => {
    const movimiento = await casos.emitir.ejecutar(
      operador,
      emisionDe(casos.chequeId, {
        monto: '900.00',
        conceptoId: undefined,
        origen: { modulo: 'cuentas-por-pagar', documentoId: '00000000-0000-4000-8000-0000000000bb' },
        conceptos: [{ claveDeSistema: 'pago_a_proveedor', montoCentavos: 90_000 }],
      }),
    );

    expect(movimiento.monto).toBe('900.00');
  });
});

describe('cómo se suma al mismo beneficiario', () => {
  it('por semana ISO pregunta de lunes a domingo (el 1 de febrero de 2026 es domingo)', async () => {
    casos = await conAprobacion({ acumularPor: 'semana' });

    await casos.emitir.ejecutar(operador, emisionDe(casos.chequeId, { monto: '50.00' }));

    expect(casos.aprobaciones.acumulado.preguntas).toEqual([
      { beneficiario: 'Proveedor S.A.', periodo: { desde: '2026-01-26', hasta: '2026-02-01' } },
    ]);
  });

  it('sin acumular cada cheque se mira solo y no se pregunta por lo anterior', async () => {
    casos = await conAprobacion({ acumularPor: 'no' });
    casos.aprobaciones.acumulado.centavos = 1_000_000;

    const movimiento = await casos.emitir.ejecutar(operador, emisionDe(casos.chequeId, { monto: '50.00' }));

    expect(movimiento.monto).toBe('50.00');
    expect(casos.aprobaciones.acumulado.preguntas).toHaveLength(0);
  });
});
