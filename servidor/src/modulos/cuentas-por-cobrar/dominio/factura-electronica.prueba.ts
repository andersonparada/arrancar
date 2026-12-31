import { describe, expect, it } from 'vitest';
import type { SolicitudDelDocumento } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { facturaElectronicaDe, type VentaConCertificadorLeida } from './factura-electronica.js';

const momento = { hoy: '2026-12-29', plazo: { diasDeAviso: 3, diasMaximos: 5 } };

const venta: VentaConCertificadorLeida = {
  estado: 'vigente',
  estadoFiscal: 'por_certificar',
  fechaDeEntrega: '2026-12-29',
  receptor: { clase: 'cf', identificacion: 'CF', nombre: 'Consumidor Final' },
  vendidaPor: 'u1',
};

const solicitud: SolicitudDelDocumento = {
  solicitudId: 's1',
  conexionId: 'c1',
  estado: 'pendiente',
  motivoDeRevision: null,
  motivoDeRechazo: null,
  motivoDeLaSat: null,
  errorDeEntrega: null,
  serie: null,
  numero: null,
  autorizacion: null,
  esDePractica: true,
  conexionDetenida: false,
  tienePdf: false,
  tieneXml: false,
  atendida: false,
};

const de = (cambios: Partial<VentaConCertificadorLeida> = {}, otra: Partial<SolicitudDelDocumento> = {}) =>
  facturaElectronicaDe({ ...venta, ...cambios }, { ...solicitud, ...otra }, momento);

describe('en qué va la factura de una venta', () => {
  it('pendiente sin salir: se está certificando y todavía se puede anular', () => {
    expect(de()).toMatchObject({ estado: 'certificando', acciones: { anular: true, corregir: false } });
  });

  it('enviada o incierta: no se toca', () => {
    for (const estado of ['enviando', 'incierta', 'recibida'] as const) {
      expect(de({}, { estado }).acciones).toEqual({ anular: false, corregir: false, emitirConFechaDeHoy: false });
    }
  });

  it('en revisión, detenida o certificada sin registrar: pide atención y lo explica', () => {
    expect(de({}, { estado: 'en_revision' })).toMatchObject({ estado: 'requiere_atencion' });
    expect(de({}, { conexionDetenida: true }).explicacion).toContain('detenida');
    const sinRegistrar = de({}, { estado: 'certificada', errorDeEntrega: 'El mes ya se declaró.' });
    expect(sinRegistrar).toMatchObject({ estado: 'requiere_atencion', explicacion: 'El mes ya se declaró.' });
  });

  it('rechazada: dice el motivo y deja corregirla y anularla', () => {
    const rechazada = de({ estadoFiscal: 'rechazado' }, { estado: 'rechazada', motivoDeRechazo: 'NIT errado' });
    expect(rechazada).toMatchObject({
      estado: 'rechazada',
      explicacion: 'NIT errado',
      acciones: { corregir: true, anular: true, emitirConFechaDeHoy: false },
    });
  });

  it('el rechazo que todavía no se anota no se toca', () => {
    expect(de({}, { estado: 'rechazada' }).acciones.anular).toBe(false);
  });

  it('rechazada y pasado el plazo: se corrige y se emite con la fecha de hoy', () => {
    const vieja = { fechaDeEntrega: '2026-12-01', estadoFiscal: 'rechazado' };
    expect(de(vieja, { estado: 'rechazada' }).acciones).toEqual({
      anular: true,
      corregir: true,
      emitirConFechaDeHoy: true,
    });
  });

  it('sin rechazo y pasado el plazo no hay qué corregir: solo se emite con la fecha de hoy', () => {
    const vieja = { fechaDeEntrega: '2026-12-01' };
    expect(de(vieja, { conexionDetenida: true }).acciones).toMatchObject({
      corregir: false,
      emitirConFechaDeHoy: true,
    });
  });

  it('el pedido sin entregar se factura al entregarlo', () => {
    expect(facturaElectronicaDe({ ...venta, fechaDeEntrega: null }, null, momento)).toMatchObject({
      estado: 'pedido',
      acciones: { anular: true },
    });
  });

  it('certificada: trae su serie y sus archivos, y ya no se corrige: solo se anula', () => {
    const lista = de(
      { estadoFiscal: 'certificado' },
      { estado: 'certificada', serie: 'A1', numero: '7', autorizacion: 'UUID', tienePdf: true, tieneXml: true },
    );
    expect(lista).toMatchObject({
      estado: 'certificada',
      documento: { serie: 'A1', numero: '7' },
      tienePdf: true,
      acciones: { anular: true, corregir: false },
    });
  });

  it('anulada sin factura', () => {
    expect(de({ estado: 'anulada' }, { estado: 'cancelada' }).estado).toBe('sin_factura');
  });
});

describe('anular la certificada', () => {
  const certificada: VentaConCertificadorLeida = { ...venta, estadoFiscal: 'certificado' };
  const conTramite = (estado: 'en_tramite' | 'por_completar' | 'rechazado' | 'hecho', otra = certificada) =>
    facturaElectronicaDe(
      otra,
      { ...solicitud, estado: 'certificada' },
      { ...momento, anulacion: { estado, porQueFalta: null } },
    ).acciones.anular;

  it('se ofrece vigente; no mientras se espera a la SAT ni ya anulada', () => {
    expect(de({ estadoFiscal: 'certificado' }, { estado: 'certificada' }).acciones.anular).toBe(true);
    expect(conTramite('en_tramite')).toBe(false);
    expect(conTramite('hecho', { ...certificada, estado: 'anulada' })).toBe(false);
  });

  it('rechazada se vuelve a pedir, y lo que quedó por completar se termina', () => {
    expect(conTramite('rechazado')).toBe(true);
    expect(conTramite('por_completar')).toBe(true);
  });
});

describe('mientras sale la que sustituye a la rechazada por la SAT', () => {
  const rechazada: Partial<VentaConCertificadorLeida> = { estadoFiscal: 'certificado', rechazadaPorLaSat: true };

  it('certificada y sin registrar todavía sigue certificando y no se vuelve a ofrecer', () => {
    const factura = de(rechazada, { estado: 'certificada', motivoDeLaSat: null });
    expect(factura.estado).toBe('certificando');
    expect(factura.acciones.sustituir).toBeUndefined();
  });

  it('la que la SAT rechazó sí ofrece la sustituta', () => {
    const factura = de(rechazada, { estado: 'certificada', motivoDeLaSat: 'El NIT no existe.' });
    expect(factura.acciones.sustituir).toBe(true);
  });

  it('incierta: dice por qué no se puede anular', () => {
    expect(de({}, { estado: 'incierta' }).explicacion).toContain('no se puede anular');
  });
});
