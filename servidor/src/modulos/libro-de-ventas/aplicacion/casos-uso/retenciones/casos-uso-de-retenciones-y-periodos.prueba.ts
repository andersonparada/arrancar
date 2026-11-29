import { PeriodoDeclarado } from '../../errores.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { facturaConRetencion, LINEA_GRANDE, unicaRetencionDe } from '../../../pruebas/ayudas-de-retenciones.soporte.js';
import {
  armarEscenarioDeVentas,
  solicitudDeVenta,
  type EscenarioDeVentas,
} from '../../../pruebas/escenario-de-ventas.soporte.js';

let e: EscenarioDeVentas;

beforeEach(() => {
  e = armarEscenarioDeVentas();
});

const informada = (documentoId: string, cambios = {}) => ({
  documentoId,
  regla: 'iva_sector_publico' as const,
  base: '1200.00',
  monto: '300.00',
  ...cambios,
});

describe('el IVA de un agente sin constancia y el control de períodos', () => {
  it('el IVA de un agente se informa aunque el mes de la factura esté declarado: se aplica en el mes de la constancia', async () => {
    const factura = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }))).documento;
    e.control.declarados.add('2026-03-01');
    e.control.bloquea = true;

    const { resultado } = await e.informar.ejecutar(e.operador, informada(factura.id));

    expect(resultado.estadoVisible).toBe('informada');
  });

  it('el IVA de un agente sin constancia se ajusta, se anula y cambia de período con el mes de la factura declarado', async () => {
    const factura = await facturaConRetencion(e);
    const { id } = unicaRetencionDe(e, factura.id);
    e.control.declarados.add('2026-03-01');
    e.control.bloquea = true;

    await e.ajustarRetencion.ejecutar(e.operador, { retencionId: id, monto: '179.99', motivo: 'Constancia' });
    await e.cambiarPeriodo.ejecutar(e.operador, { retencionId: id, periodo: '2026-05-05', motivo: 'Mes correcto' });
    await e.anularRetencion.ejecutar(e.operador, { retencionId: id, motivo: 'Error' });

    expect(unicaRetencionDe(e, factura.id)).toMatchObject({ estado: 'anulada', periodoDeAplicacion: '2026-05-01' });
  });

  it('con el control de períodos encendido no se informa el ISR sobre un mes declarado', async () => {
    const factura = (await e.registrar.ejecutar(e.operador, solicitudDeVenta({ lineas: [LINEA_GRANDE] }))).documento;
    e.control.declarados.add('2026-03-01');
    e.control.bloquea = true;

    await expect(
      e.informar.ejecutar(e.operador, informada(factura.id, { regla: 'isr_opcional_simplificado' })),
    ).rejects.toThrow(PeriodoDeclarado);
  });
});
