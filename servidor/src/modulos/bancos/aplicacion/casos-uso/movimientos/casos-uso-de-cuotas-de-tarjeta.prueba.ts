import { beforeEach, describe, expect, it } from 'vitest';
import { CuotasInvalidas, CuotasYaFacturadas } from '../../../dominio/errores-de-cortes.js';
import { CONCEPTO_DE_DEBITO } from '../../../pruebas/conceptos-de-prueba.js';
import { CUENTA, armarEntorno, nota, operador } from './soporte-de-pruebas-de-movimientos.js';

let casos: ReturnType<typeof armarEntorno>;

beforeEach(() => {
  casos = armarEntorno();
  casos.registros.tarjetas.set(CUENTA, null);
});

const cargo = (cambios = {}) =>
  nota({ tipo: 'debito', monto: '1000.00', beneficiario: 'Comercio', conceptoId: CONCEPTO_DE_DEBITO, ...cambios });

describe('las compras en cuotas de una tarjeta', () => {
  it('reparte el cargo en cuotas y la última absorbe el redondeo', async () => {
    const registrado = await casos.crear.ejecutar(operador, cargo({ cuotas: 3 }));

    expect(casos.cuotas.porMovimiento.get(registrado.id)).toEqual(['333.33', '333.33', '333.34']);
  });

  it('un cargo sin cuotas no guarda ninguna', async () => {
    const registrado = await casos.crear.ejecutar(operador, cargo());

    expect(casos.cuotas.porMovimiento.has(registrado.id)).toBe(false);
  });

  it('las cuotas son solo de las tarjetas, solo de los débitos y de 2 a 60', async () => {
    const sinTarjeta = armarEntorno();

    await expect(sinTarjeta.crear.ejecutar(operador, cargo({ cuotas: 3 }))).rejects.toThrow(CuotasInvalidas);
    await expect(casos.crear.ejecutar(operador, nota({ tipo: 'credito', cuotas: 3 }))).rejects.toThrow(CuotasInvalidas);
    await expect(casos.crear.ejecutar(operador, cargo({ cuotas: 1 }))).rejects.toThrow(CuotasInvalidas);
  });

  it('corregir el cargo rehace las cuotas con el monto nuevo', async () => {
    const registrado = await casos.crear.ejecutar(operador, cargo({ cuotas: 2 }));

    await casos.actualizar.ejecutar(operador, {
      movimientoId: registrado.id,
      solicitud: cargo({ monto: '600.00', cuotas: 3 }),
      esSaldoInicial: false,
    });

    expect(casos.cuotas.porMovimiento.get(registrado.id)).toEqual(['200.00', '200.00', '200.00']);
  });

  it('con una cuota ya facturada el cargo no se corrige, anula ni elimina', async () => {
    const registrado = await casos.crear.ejecutar(operador, cargo({ cuotas: 2 }));
    casos.cuotas.marcadas.add(registrado.id);

    await expect(
      casos.actualizar.ejecutar(operador, {
        movimientoId: registrado.id,
        solicitud: cargo({ monto: '900.00' }),
        esSaldoInicial: false,
      }),
    ).rejects.toThrow(CuotasYaFacturadas);
    await expect(casos.anular.ejecutar(operador, { movimientoId: registrado.id, motivo: 'Prueba' })).rejects.toThrow(
      CuotasYaFacturadas,
    );
    await expect(casos.eliminar.ejecutar(operador, { movimientoId: registrado.id, motivo: 'Prueba' })).rejects.toThrow(
      CuotasYaFacturadas,
    );
  });

  it('anular un cargo sin cuotas facturadas quita sus cuotas: nunca llegarán al emisor', async () => {
    const registrado = await casos.crear.ejecutar(operador, cargo({ cuotas: 2 }));

    await casos.anular.ejecutar(operador, { movimientoId: registrado.id, motivo: 'Compra devuelta' });

    expect(casos.cuotas.porMovimiento.has(registrado.id)).toBe(false);
  });
});
