import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { CertificacionesDeVentas } from '../../../puertos/puertos-de-certificaciones.js';
import type { VentaParaAnular } from '../../../puertos/puertos-de-ventas.js';
import { AnulacionDeLaFacturaDeVenta } from './anulacion-de-la-factura.js';

const anotadas: { fecha: string }[] = [];

const certificaciones = {
  buscar: async () => ({ id: 'certificacion', documentoDeLibroId: 'documento' }),
  anotarAnulacionEnLaSat: async (_id: string, anulacion: { fecha: string }) => void anotadas.push(anulacion),
} as unknown as CertificacionesDeVentas;

const anulacion = new AnulacionDeLaFacturaDeVenta({
  certificaciones,
  auditoria: { registrar: async () => undefined },
  moduloDeFacturas: { exigirActivo: async () => undefined },
  facturas: {
    registrar: async () => Promise.reject(new Error('No se registra al anular.')),
    facturaConAutorizacion: async () => Promise.reject(new Error('No se consulta al anular.')),
    tiposEnLaFecha: async () => Promise.reject(new Error('No se consultan al anular.')),
    // El libro ya había reflejado la anulación con la fecha de la bandeja de la SAT.
    anular: async () => ({ fechaDeAnulacion: '2026-03-02', avisos: ['Rectifique el IVA de marzo.'] }),
  },
});

describe('la factura al anular su venta', () => {
  it('guarda una sola fecha de anulación, la del libro, y devuelve sus avisos', async () => {
    const avisos = await anulacion.anular({
      operador: {} as Operador,
      venta: { certificacionId: 'certificacion' } as VentaParaAnular,
      motivo: 'Anulada por el emisor',
      factura: { causa: 'fel_anulada_en_la_sat', fecha: '2026-03-05' },
    });

    expect(anotadas).toMatchObject([{ fecha: '2026-03-02' }]);
    expect(avisos).toEqual(['Rectifique el IVA de marzo.']);
  });
});
