import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { VentaPorCertificar } from '../../../puertos/puertos-de-certificacion-de-venta.js';
import { CertificacionDeLaVenta, type DependenciasDeCertificacion } from './certificacion-de-la-venta.js';

const operador = { empresaId: 'e' } as Operador;

const venta = (cambios: Partial<VentaPorCertificar> = {}): VentaPorCertificar => ({
  ventaId: 'v',
  tipoDte: 'FACT',
  conexionId: 'c',
  localidadId: 'l',
  condicion: 'contado',
  clienteId: null,
  receptor: { clase: 'cf', identificacion: 'CF', nombre: 'Consumidor Final' },
  fechaDeEntrega: '2026-12-29',
  totalCentavos: 5_000,
  pagadoCentavos: 5_000,
  regimenIva: 'general',
  lineas: [
    {
      ...{ tipo: 'servicio', descripcion: 'Corte', cantidad: '1.0000', precioUnitarioCentavos: 5_000 },
      ...{ descuentoCentavos: 0, totalCentavos: 5_000, claseFiscal: 'gravada' as const },
      ...{ escenarioDeExencion: null, conceptoDeIngresoId: 'ingreso' },
    },
  ],
  ...cambios,
});

function preparar(guardada: VentaPorCertificar) {
  const ordenes = {
    revisarEnElLibro: vi.fn().mockResolvedValue({ retencionesCentavos: 0 }),
    revisarEmision: vi.fn(),
    solicitarEmision: vi.fn(),
  };
  const certificacion = new CertificacionDeLaVenta({
    modulos: { exigirActivos: vi.fn() },
    ventas: { leer: async () => guardada },
    clientes: { ficha: async () => null },
    emisores: { de: async () => ({}) },
    ajustes: {
      nitEnVentasMenores: async () => 'sugerir',
      topeDeConsumidorFinalCentavos: async () => 250_000,
      plazoDeEmision: async () => ({ diasDeAviso: 3, diasMaximos: 5 }),
    },
    ordenes,
    reloj: { hoy: async () => '2026-12-30' },
    ahora: () => new Date('2026-12-30T18:00:00Z'),
  } as unknown as DependenciasDeCertificacion);
  return { certificacion, ordenes };
}

describe('pedir la factura de una venta', () => {
  it('de una venta entregada encola la solicitud con el día de la entrega', async () => {
    const { certificacion, ordenes } = preparar(venta());

    await certificacion.pedir(operador, 'v');

    expect(ordenes.solicitarEmision).toHaveBeenCalledWith(
      operador,
      expect.objectContaining({ documentoId: 'v', topeDeConsumidorFinalCentavos: 250_000 }),
    );
    expect(ordenes.solicitarEmision.mock.calls[0]![1].documento.emitidoEn).toBe('2026-12-29T12:00:00-06:00');
  });

  it('la cambiaria cobrada por completo pide dejar algo fiado y no llega a Factura electrónica', async () => {
    const { certificacion, ordenes } = preparar(venta({ tipoDte: 'FCAM', condicion: 'mixto' }));

    await expect(certificacion.pedir(operador, 'v')).rejects.toMatchObject({ codigo: 'cambiaria_sin_saldo' });
    expect(ordenes.solicitarEmision).not.toHaveBeenCalled();
  });

  it('de un pedido sin entregar solo revisa', async () => {
    const { certificacion, ordenes } = preparar(venta({ fechaDeEntrega: null }));

    await certificacion.pedir(operador, 'v');

    expect(ordenes.revisarEmision).toHaveBeenCalled();
    expect(ordenes.solicitarEmision).not.toHaveBeenCalled();
  });

  it('no toma de contado el pedido de quien retiene, aunque el anticipo quepa en el neto', async () => {
    const { certificacion, ordenes } = preparar(venta({ fechaDeEntrega: null, pagadoCentavos: 500 }));
    ordenes.revisarEnElLibro.mockResolvedValue({ retencionesCentavos: 100 });

    await expect(certificacion.pedir(operador, 'v')).rejects.toMatchObject({
      codigo: 'pedido_de_contado_con_retencion',
    });
    expect(ordenes.revisarEmision).not.toHaveBeenCalled();
  });

  it('no encola con una fecha fuera del plazo, salvo que se pida emitirla con otra', async () => {
    const vieja = preparar(venta({ fechaDeEntrega: '2026-12-20' }));

    await expect(vieja.certificacion.pedir(operador, 'v')).rejects.toMatchObject({
      codigo: 'fuera_del_plazo_de_emision',
    });
    await vieja.certificacion.pedir(operador, 'v', { fecha: '2026-12-30', reemplazaAId: 'anterior' });

    expect(vieja.ordenes.solicitarEmision).toHaveBeenCalledTimes(1);
    expect(vieja.ordenes.solicitarEmision.mock.calls[0]![1]).toMatchObject({
      reemplazaAId: 'anterior',
      documento: { emitidoEn: '2026-12-30T12:00:00-06:00' },
    });
  });

  it('avisa desde el tercer día', async () => {
    const { certificacion } = preparar(venta());

    expect(await certificacion.avisosDeLaFecha(operador, '2026-12-28')).toEqual([]);
    expect(await certificacion.avisosDeLaFecha(operador, '2026-12-27')).toHaveLength(1);
  });

  it('no admite la cambiaria de contado ni una línea sin concepto', async () => {
    const contado = preparar(venta({ tipoDte: 'FCAM' }));
    const sinConcepto = preparar(
      venta({ lineas: venta().lineas.map((una) => ({ ...una, conceptoDeIngresoId: null })) }),
    );

    await expect(contado.certificacion.pedir(operador, 'v')).rejects.toMatchObject({
      codigo: 'factura_cambiaria_de_contado',
    });
    await expect(sinConcepto.certificacion.pedir(operador, 'v')).rejects.toMatchObject({
      codigo: 'linea_no_facturable',
    });
    expect(sinConcepto.ordenes.solicitarEmision).not.toHaveBeenCalled();
  });
});
