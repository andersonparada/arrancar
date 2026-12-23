import { beforeEach, describe, expect, it } from 'vitest';
import { EscenarioDeSoporteYFactura } from '../../../pruebas/escenario-de-soporte-y-factura.js';
import { AnotarFacturaDeFaltantes } from './anotar-factura-de-faltantes.js';

let e: EscenarioDeSoporteYFactura;

beforeEach(async () => {
  e = new EscenarioDeSoporteYFactura();
  await e.entran('2026-08-01');
});

const FEL = { serieFel: 'A', numeroFel: '1', autorizacionFel: '11111111-2222-3333-4444-555555555555' };

describe('anotar la factura de varias líneas', () => {
  it('la que ya decía lo mismo conserva quién y cuándo, y no pide motivo', async () => {
    const { ajusteId, lineaIds } = await e.faltantes({ cuantos: 2, soporte: false });
    const [anotada, pendiente] = lineaIds as [string, string];
    await e.facturar({ ajusteId, lineaId: anotada });
    const antes = e.ajustes.extras.get(anotada)!;
    const otra = { ...e.operador, usuarioId: 'otro-usuario' };

    const pedido = { ajusteId, lineas: [anotada, pendiente], motivo: null, ...FEL };
    await new AnotarFacturaDeFaltantes(e.dependenciasDeSoporteYFactura).ejecutar(otra, pedido, e.vista);

    expect(e.ajustes.extras.get(anotada)).toMatchObject({
      facturaResueltaPor: e.aprobador.usuarioId,
      facturaResueltaEn: antes.facturaResueltaEn,
    });
    expect(e.ajustes.extras.get(pendiente)).toMatchObject({ facturaResueltaPor: 'otro-usuario' });
  });
});
