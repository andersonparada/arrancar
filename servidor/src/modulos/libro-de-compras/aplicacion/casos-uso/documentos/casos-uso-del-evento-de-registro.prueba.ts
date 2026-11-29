/**
 * Lo que sale en `documento_registrado` v2 (diseño de Contabilidad §4.2): se publica dentro de la transacción del registro,
 * con los montos reales del documento (líneas, activo fijo, retenciones), la fecha de efecto y la factura que corrige una nota.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  crearEscenario,
  operador,
  proveedorId,
  solicitud,
} from '../../../pruebas/escenario-de-documentos-en-memoria.soporte.js';
import type { SolicitudDeDocumento } from '../../dto/solicitud-de-documento.js';
import { RegistrarDocumento } from './registrar-documento.js';

let e = crearEscenario();
const registrar = (cambios: Partial<SolicitudDeDocumento> = {}) =>
  new RegistrarDocumento(e.dependencias).ejecutar(operador, {
    solicitud: solicitud(cambios),
    puedeAjustarRetenciones: false,
  });
const eventoPublicado = () => e.publicadorEventos.publicados[0]!;

beforeEach(() => {
  e = crearEscenario();
});

describe('el evento de documento registrado, versión 2', () => {
  it('lleva las líneas con sus montos, el período del libro, el régimen y los datos del documento', async () => {
    const { documento } = await registrar();

    const evento = eventoPublicado();
    expect(evento.version).toBe(2);
    expect(evento.datos).toMatchObject({
      documentoId: documento.id,
      empresaId: operador.empresaId,
      destino: 'cuentas-por-pagar',
      totalCentavos: 112_000,
      fechaDeEfecto: documento.fechaEmision,
      periodoDelLibro: documento.periodo,
      regimenIva: 'general',
      serie: documento.serie,
      numero: documento.numero,
      retenciones: [],
      documentoAfectado: null,
    });
    const [linea] = (evento.datos as { lineas: unknown[] }).lineas;
    expect(linea).toMatchObject({
      numero: 1,
      tipo: 'bien',
      esActivoFijo: false,
      esCombustible: false,
      baseCentavos: 100_000,
      ivaCentavos: 12_000,
      ivaNoAcreditableCentavos: 0,
      totalCentavos: 112_000,
    });
  });

  it('se publica en el mismo paso que el registro, junto a lo que se guardó', async () => {
    await registrar();

    expect(e.repositorio.agregados).toHaveLength(1);
    expect(e.publicadorEventos.nombres()).toEqual(['libro-de-compras.documento_registrado']);
  });

  it('un documento emitido antes de la fecha de inicio de la empresa se fecha ese día', async () => {
    e.empresa.fechaDeInicioDeLaEmpresa = '2026-09-20';

    const { documento } = await registrar({ fechaEmision: '2026-08-15', fechaRecepcion: '2026-09-25' });

    expect(documento.fechaEmision).toBe('2026-08-15');
    expect(eventoPublicado().datos).toMatchObject({ fechaDeEfecto: '2026-09-20', fechaEmision: '2026-08-15' });
  });

  it('una nota de crédito lleva la fecha de la factura del libro que corrige', async () => {
    const facturaId = crypto.randomUUID();
    e.consultas.facturas.set(facturaId, {
      id: facturaId,
      tipo: 'factura',
      estado: 'vigente',
      proveedorId: proveedorId,
      destino: 'cuentas-por-pagar',
      motivoSinCredito: null,
      regimenIvaDeLaEmpresa: 'general',
      fechaEmision: '2026-07-04',
      muestraEnReportesSat: true,
      total: 112_000,
      iva: 12_000,
      totalDeNotasDeCredito: 0,
      ivaDeNotasDeCredito: 0,
      totalDeNotasDeDebito: 0,
      ivaDeNotasDeDebito: 0,
    });

    await registrar({
      tipo: 'nota_de_credito',
      documentoAfectadoId: facturaId,
      numero: '55',
      lineas: [{ ...solicitud().lineas[0]!, total: '560.00' }],
    });

    expect(eventoPublicado().datos).toMatchObject({
      tipo: 'nota_de_credito',
      documentoAfectado: { documentoId: facturaId, fechaDeEfecto: '2026-07-04' },
    });
  });
});
