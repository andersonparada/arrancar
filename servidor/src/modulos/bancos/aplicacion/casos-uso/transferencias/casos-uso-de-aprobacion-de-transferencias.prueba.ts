import { describe, expect, it } from 'vitest';
import { NivelesDeAprobacion } from '../../../dominio/aprobaciones/niveles-de-aprobacion.js';
import { RequiereAprobacion } from '../../errores-de-aprobaciones.js';
import { DESTINO, ORIGEN, armarEntorno, operador, solicitud } from './soporte-de-pruebas-de-transferencias.js';

/** Desde Q100.00 pide una persona. */
const NIVELES = NivelesDeAprobacion.desde([{ desdeCentavos: 10_000, aprobadores: 1 }]);

describe('registrar una transferencia con la aprobación de transferencias', () => {
  it('apagada se registra directo, sin importar el monto', async () => {
    const casos = await armarEntorno();

    const registrada = await casos.registrar.ejecutar(operador, solicitud({ monto: '900.00' }));

    expect(registrada.monto).toBe('900.00');
  });

  it('encendida y sobre el umbral pide aprobación y no mueve el dinero', async () => {
    const casos = await armarEntorno({ reglasDeAprobacion: { transferencias: true, niveles: NIVELES } });

    const intento = casos.registrar.ejecutar(operador, solicitud({ monto: '100.00' }));

    await expect(intento).rejects.toBeInstanceOf(RequiereAprobacion);
    await expect(intento).rejects.toMatchObject({ detalles: { aprobadores: 1, acumulado: '100.00', nivel: 1 } });
    expect(await casos.movimientos.saldoDe(ORIGEN)).toBe('1000.00');
    expect(await casos.movimientos.saldoDe(DESTINO)).toBe('0.00');
  });

  it('bajo el umbral se registra directo', async () => {
    const casos = await armarEntorno({ reglasDeAprobacion: { transferencias: true, niveles: NIVELES } });

    const registrada = await casos.registrar.ejecutar(operador, solicitud({ monto: '99.99' }));

    expect(registrada.monto).toBe('99.99');
  });

  it('el «beneficiario» de una transferencia es su cuenta destino', async () => {
    const casos = await armarEntorno({ reglasDeAprobacion: { transferencias: true, niveles: NIVELES } });
    casos.aprobaciones.acumulado.centavos = 9_000;

    await expect(casos.registrar.ejecutar(operador, solicitud({ monto: '20.00' }))).rejects.toMatchObject({
      detalles: { acumulado: '110.00' },
    });
    expect(casos.aprobaciones.acumulado.preguntas).toEqual([
      { cuentaDestinoId: DESTINO, periodo: { desde: '2026-01-15', hasta: '2026-01-15' } },
    ]);
  });

  it('una transferencia ya aprobada en una solicitud no vuelve a evaluarse', async () => {
    const casos = await armarEntorno({ reglasDeAprobacion: { transferencias: true, niveles: NIVELES } });

    const registrada = await casos.registrar.ejecutar(operador, solicitud({ monto: '500.00', desdeSolicitud: true }));

    expect(registrada.monto).toBe('500.00');
  });
});
