import { describe, expect, it } from 'vitest';
import type { FacturaElectronica } from '../../servicios/factura-electronica.api';
import { mensajeDelMostrador, ofreceConstancia, sigueEsperando, SIN_FACTURA_TODAVIA } from './mensajes-de-factura';

const factura = (cambios: Partial<FacturaElectronica> = {}): FacturaElectronica => ({
  estado: 'certificando',
  explicacion: null,
  documento: null,
  esDePractica: false,
  tienePdf: false,
  tieneXml: false,
  receptor: { clase: 'cf', identificacion: 'CF', nombre: 'Consumidor final' },
  acciones: { corregir: false, emitirConFechaDeHoy: false, anular: false },
  ...cambios,
});

describe('mensajeDelMostrador', () => {
  it('mientras espera dice que está certificando', () => {
    expect(mensajeDelMostrador(null, false).titulo).toContain('Certificando');
    expect(mensajeDelMostrador(factura(), false).titulo).toContain('Certificando');
  });

  it('si tarda, dice al cajero qué decirle al cliente', () => {
    for (const leida of [factura(), null]) {
      const mensaje = mensajeDelMostrador(leida, true);
      expect(mensaje.detalle).toBe(SIN_FACTURA_TODAVIA);
      expect(mensaje.paraElCliente).toContain('en trámite');
    }
  });

  it('lista, da serie y número; rechazada, explica por qué', () => {
    const lista = factura({ estado: 'certificada', documento: { serie: 'A', numero: '7', autorizacion: 'x' } });
    expect(mensajeDelMostrador(lista, true)).toMatchObject({
      titulo: 'Factura lista',
      detalle: 'Serie A, número 7',
    });
    const rechazada = factura({ estado: 'rechazada', explicacion: 'El NIT no existe.' });
    expect(mensajeDelMostrador(rechazada, false).detalle).toContain('El NIT no existe.');
    expect(sigueEsperando(rechazada)).toBe(false);
  });
});

describe('ofreceConstancia', () => {
  const pagada = { estado: 'vigente' as const, pagos: [{ vigente: true }] };

  it('solo con pago, sin factura y si la empresa la ofrece', () => {
    expect(ofreceConstancia(pagada, factura(), 'ofrecer')).toBe(true);
    expect(ofreceConstancia(pagada, factura(), 'no_ofrecer')).toBe(false);
    expect(ofreceConstancia(pagada, factura({ estado: 'certificada' }), 'ofrecer')).toBe(false);
    expect(ofreceConstancia({ estado: 'vigente', pagos: [] }, factura(), 'ofrecer')).toBe(false);
  });
});
