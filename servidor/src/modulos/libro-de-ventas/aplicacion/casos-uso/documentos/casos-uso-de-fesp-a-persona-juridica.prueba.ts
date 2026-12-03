import { beforeEach, describe, expect, it } from 'vitest';
import { FespAPersonaJuridica, MotivoDeConfirmacionInvalido } from '../../../dominio/fesp-a-persona-juridica.js';
import {
  armarEscenarioDeVentas,
  solicitudDeVenta,
  type EscenarioDeVentas,
} from '../../../pruebas/escenario-de-ventas.soporte.js';

let e: EscenarioDeVentas;

beforeEach(() => {
  e = armarEscenarioDeVentas();
});

const registrar = (cambios = {}) => e.registrar.ejecutar(e.operador, solicitudDeVenta(cambios));

describe('empresa persona jurídica', () => {
  const fesp = (cambios = {}) => registrar({ tipo: 'factura_especial_recibida', ...cambios });

  beforeEach(() => {
    e.historial.regimen = {
      regimenIva: 'general',
      regimenIsr: 'utilidades',
      esAgenteDeRetencionIva: false,
      tipoDePersona: 'juridica',
    };
  });

  it('sin confirmar, avisa y no registra nada', async () => {
    await expect(fesp()).rejects.toThrow(FespAPersonaJuridica);
    expect(e.auditoria.entradas).toHaveLength(0);
  });

  it('con el motivo vacío o de más de 300 caracteres, lo rechaza', async () => {
    await expect(fesp({ confirmar: { motivo: '  ' } })).rejects.toThrow(MotivoDeConfirmacionInvalido);
    await expect(fesp({ confirmar: { motivo: 'x'.repeat(301) } })).rejects.toThrow(MotivoDeConfirmacionInvalido);
  });

  it('confirmada con su motivo, se registra y queda auditada', async () => {
    const { documento } = await fesp({ confirmar: { motivo: 'Proveedor sin factura' } });

    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'libro-de-ventas.documentos', registroId: documento.id, accion: 'confirmar' },
    ]);
    expect(e.auditoria.entradas[0]!.motivo).toContain('Proveedor sin factura');
  });

  it('una factura normal no pide confirmación', async () => {
    await registrar();
    expect(e.auditoria.entradas).toHaveLength(0);
  });
});
