import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { FacturaCertificada, type Certificada, type DependenciasDeLaFactura } from './factura-certificada.js';

const operador = { empresaId: 'e' } as Operador;

const certificada = {
  aviso: { dte: { emitidoEn: new Date('2026-12-29T18:00:00Z'), ivaCentavos: 600 }, serie: 'A', numero: '1' },
  venta: { pagos: [], esDirecta: false },
  factura: { totalCentavos: 5_600, clienteId: 'c', receptor: {}, lineas: [] },
} as unknown as Certificada;

describe('registrar la factura certificada', () => {
  it('si el Libro no da el total de la venta, lo dice sin mandar a corregir una factura ya emitida', async () => {
    const registrarDelCertificador = vi.fn();
    const factura = new FacturaCertificada({
      facturas: { registrar: async () => ({ totalCentavos: 5_000 }) },
      certificaciones: { registrarDelCertificador },
    } as unknown as DependenciasDeLaFactura);

    await expect(factura.registrar(operador, certificada)).rejects.toMatchObject({
      codigo: 'total_certificado_no_cuadra',
      message: expect.stringContaining('ya está certificada'),
    });
    expect(registrarDelCertificador).not.toHaveBeenCalled();
  });
});
