import { beforeEach, describe, expect, it } from 'vitest';
import type { ReglasDeAprobacion } from '../../../dominio/aprobaciones/evaluador-de-aprobacion.js';
import { NivelesDeAprobacion } from '../../../dominio/aprobaciones/niveles-de-aprobacion.js';
import { CONCEPTO_DE_CARGO_DEL_BANCO, CONCEPTO_GENERAL, idDeSistema } from '../../../pruebas/conceptos-de-prueba.js';
import { CorreccionRequiereAprobacion, RequiereAprobacion } from '../../errores-de-aprobaciones.js';
import { armarEntorno, nota, operador } from './soporte-de-pruebas-de-movimientos.js';

/** Desde Q100.00 pide una persona. */
const NIVELES = NivelesDeAprobacion.desde([{ desdeCentavos: 10_000, aprobadores: 1 }]);

const debito = (cambios: Record<string, unknown> = {}) =>
  nota({ tipo: 'debito', beneficiario: 'Juan Pérez', monto: '150.00', ...cambios });

let casos: ReturnType<typeof armarEntorno>;

const conAprobacion = (cambios: Partial<ReglasDeAprobacion> = {}) =>
  armarEntorno({
    permiteSobregiro: true,
    cuentasPorPagar: true,
    reglasDeAprobacion: { notasDeDebito: true, niveles: NIVELES, ...cambios },
  });

describe('registrar una nota con la aprobación de notas de débito', () => {
  beforeEach(() => {
    casos = conAprobacion();
  });

  it('una nota de débito sobre el umbral pide aprobación y no se crea', async () => {
    const intento = casos.crear.ejecutar(operador, debito());

    await expect(intento).rejects.toBeInstanceOf(RequiereAprobacion);
    await expect(intento).rejects.toMatchObject({ detalles: { aprobadores: 1, acumulado: '150.00', nivel: 1 } });
    expect(await casos.registros.saldoDe(debito().cuentaBancariaId)).toBe('0.00');
  });

  it('bajo el umbral se registra directo', async () => {
    const creada = await casos.crear.ejecutar(operador, debito({ monto: '99.99' }));

    expect(creada.monto).toBe('99.99');
  });

  it('una nota de crédito nunca pide aprobación', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ monto: '900.00' }));

    expect(creada.tipo).toBe('credito');
    expect(casos.aprobaciones.acumulado.preguntas).toHaveLength(0);
  });

  it('un débito con un concepto que no pide aprobación (cargo del banco) se registra directo', async () => {
    const creada = await casos.crear.ejecutar(operador, debito({ conceptoId: CONCEPTO_DE_CARGO_DEL_BANCO }));

    expect(creada.monto).toBe('150.00');
  });

  it('el saldo inicial no pasa por aprobación', async () => {
    const creada = await casos.crear.ejecutar(operador, nota({ saldoInicial: true, conceptoId: undefined }));

    expect(creada.saldoInicial).toBe(true);
  });

  it('lo que registra otro módulo no pasa por aprobación', async () => {
    const origen = { modulo: 'cuentas-por-pagar', documentoId: '00000000-0000-4000-8000-0000000000bb' };
    const lineas = [{ claveDeSistema: 'pago_a_proveedor' as const, montoCentavos: 15_000 }];

    const creada = await casos.crear.ejecutar(operador, debito({ origen, conceptos: lineas, conceptoId: undefined }));

    expect(creada.moduloDeOrigen).toBe('cuentas-por-pagar');
  });

  it('lo que ya aprobó una solicitud se registra sin volver a evaluarse', async () => {
    const creada = await casos.crear.ejecutar(operador, debito({ desdeSolicitud: true }));

    expect(creada.monto).toBe('150.00');
  });

  it('un débito con el concepto reservado por un módulo apagado sí pide aprobación', async () => {
    casos = armarEntorno({
      permiteSobregiro: true,
      reglasDeAprobacion: { notasDeDebito: true, niveles: NIVELES },
    });

    await expect(
      casos.crear.ejecutar(operador, debito({ conceptoId: idDeSistema('anticipo_por_liquidar') })),
    ).rejects.toBeInstanceOf(RequiereAprobacion);
  });
});

describe('registrar una nota con la aprobación de notas apagada', () => {
  it('se registra directo, sin importar el monto', async () => {
    casos = armarEntorno({ permiteSobregiro: true });

    const creada = await casos.crear.ejecutar(operador, debito({ monto: '900.00' }));

    expect(creada.monto).toBe('900.00');
  });
});

describe('corregir una nota que pide aprobación', () => {
  let notaId: string;

  beforeEach(async () => {
    casos = conAprobacion();
    notaId = (await casos.crear.ejecutar(operador, debito({ desdeSolicitud: true, monto: '200.00' }))).id;
  });

  const corregir = (cambios: Record<string, unknown>) =>
    casos.actualizar.ejecutar(operador, {
      movimientoId: notaId,
      esSaldoInicial: false,
      solicitud: debito({ monto: '200.00', ...cambios }),
    });

  it('subir el monto se rechaza: se anula y se solicita otra', async () => {
    await expect(corregir({ monto: '250.00' })).rejects.toBeInstanceOf(CorreccionRequiereAprobacion);
  });

  it('cambiar el beneficiario se rechaza', async () => {
    await expect(corregir({ beneficiario: 'Otra persona' })).rejects.toBeInstanceOf(CorreccionRequiereAprobacion);
  });

  it('cambiar solo mayúsculas y acentos del beneficiario no es otro beneficiario', async () => {
    const corregida = await corregir({ beneficiario: 'JUAN PEREZ' });

    expect(corregida.beneficiario).toBe('JUAN PEREZ');
  });

  it('bajar el monto, cambiar la fecha o la referencia se corrige como siempre', async () => {
    const corregida = await corregir({ monto: '150.00', fecha: '2026-01-20', referencia: 'Boleta 999' });

    expect(corregida).toMatchObject({ monto: '150.00', fecha: '2026-01-20', referencia: 'Boleta 999' });
  });

  it('cambiar el concepto se corrige como siempre', async () => {
    const corregida = await corregir({ conceptoId: CONCEPTO_DE_CARGO_DEL_BANCO });

    expect(corregida.conceptoId).toBe(CONCEPTO_DE_CARGO_DEL_BANCO);
  });

  it('convertir un crédito en un débito que pediría aprobación también se rechaza', async () => {
    const credito = await casos.crear.ejecutar(operador, nota({ monto: '500.00', conceptoId: CONCEPTO_GENERAL }));

    await expect(
      casos.actualizar.ejecutar(operador, {
        movimientoId: credito.id,
        esSaldoInicial: false,
        solicitud: debito({ monto: '500.00' }),
      }),
    ).rejects.toBeInstanceOf(CorreccionRequiereAprobacion);
  });

  it('con la aprobación apagada se corrige hacia arriba sin problema', async () => {
    casos.aprobaciones.politica.cambiar({ notasDeDebito: false });

    const corregida = await corregir({ monto: '250.00' });

    expect(corregida.monto).toBe('250.00');
  });
});
