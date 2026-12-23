import { describe, expect, it } from 'vitest';
import { EscenarioDeVentasEnMemoria } from '../../../pruebas/escenario-de-ventas.js';

describe('registrar una venta y la fecha de inicio', () => {
  it('no registra una venta antes de que la empresa empiece, y sí desde el propio día', async () => {
    const e = await new EscenarioDeVentasEnMemoria().preparar();
    const registrar = () => e.registrar.ejecutar(e.operador, e.solicitud());
    e.cargaInicial.fechaDeInicio = '2026-12-01';

    await expect(registrar()).rejects.toMatchObject({ codigo: 'fecha_anterior_al_inicio' });
    expect(e.ventas.guardadas).toEqual([]);
    expect(e.publicador.nombres()).toEqual([]);

    e.cargaInicial.fechaDeInicio = '2026-11-20';
    await expect(registrar()).resolves.toMatchObject({ estado: 'vigente' });
  });
});
