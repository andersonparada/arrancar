import { beforeEach, describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../core/compartido/pruebas/dobles-compartidos.js';
import type { DocumentoParaDestino } from '../../../core/contratos/libro-de-compras.contratos.js';
import {
  AplicacionesEnMemoria,
  CondicionesEnMemoria,
  DocumentosDeCompraEnMemoria,
  DocumentosEnMemoria,
  PlazoFijo,
} from '../../pruebas/dobles-de-documentos.js';
import { TiposDeCambioEnMemoria } from '../../pruebas/dobles-de-moneda.js';
import { RecibirDocumento } from './recibir-documento.js';

const PROVEEDOR = crypto.randomUUID();
const operador = operadorDePrueba();

let aplicaciones: AplicacionesEnMemoria;
let documentos: DocumentosEnMemoria;
let tipos: TiposDeCambioEnMemoria;
let recibir: RecibirDocumento;

/** Una factura de 1,000.00 dólares (Q7,500.00 al tipo 7.5) con Q750.00 retenidos (100.00 dólares). */
const enDolares = (cambios: Partial<DocumentoParaDestino> = {}): DocumentoParaDestino => ({
  documentoId: crypto.randomUUID(),
  tipo: 'factura',
  proveedorId: PROVEEDOR,
  documentoAfectadoId: null,
  fechaEmision: '2026-03-10',
  totalCentavos: 750000,
  retencionesCentavos: 75000,
  moneda: 'USD',
  tipoDeCambio: '7.5',
  fechaDelTipoDeCambio: '2026-03-10',
  totalEnMonedaCentavos: 100000,
  retencionesEnMonedaCentavos: 10000,
  tieneActivoFijo: false,
  ...cambios,
});

beforeEach(() => {
  aplicaciones = new AplicacionesEnMemoria();
  documentos = new DocumentosEnMemoria(aplicaciones);
  tipos = new TiposDeCambioEnMemoria();
  tipos.tipos.set('USD', { referencia: '7.6' });
  recibir = new RecibirDocumento({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    documentos,
    aplicaciones,
    cargos: documentos,
    condiciones: new CondicionesEnMemoria(),
    documentosDeCompra: new DocumentosDeCompraEnMemoria(),
    plazo: new PlazoFijo(1),
    tiposDeCambio: tipos,
  });
});

const guardadoDe = (documentoId: string) => documentos.documentos.find((d) => d.documentoId === documentoId)!;

describe('recibir un documento en moneda extranjera', () => {
  it('la deuda queda en la moneda del documento y su equivalente fiscal en quetzales', async () => {
    const factura = enDolares();

    await recibir.ejecutar(operador, factura);

    expect(guardadoDe(factura.documentoId)).toMatchObject({
      moneda: 'USD',
      tipoDeCambio: '7.5',
      fechaDelTipoDeCambio: '2026-03-10',
      totalCentavos: 100000,
      retencionesCentavos: 10000,
      totalEnQuetzalesCentavos: 750000,
      retencionesEnQuetzalesCentavos: 75000,
    });
  });

  it('un documento sin moneda (el de siempre) es en quetzales, con el tipo uno', async () => {
    const factura = enDolares({ moneda: undefined, tipoDeCambio: undefined, totalEnMonedaCentavos: undefined });
    delete factura.retencionesEnMonedaCentavos;
    delete factura.fechaDelTipoDeCambio;

    await recibir.ejecutar(operador, factura);

    expect(guardadoDe(factura.documentoId)).toMatchObject({
      moneda: 'GTQ',
      tipoDeCambio: '1',
      fechaDelTipoDeCambio: null,
      totalCentavos: 750000,
      totalEnQuetzalesCentavos: 750000,
      retencionesCentavos: 75000,
      retencionesEnQuetzalesCentavos: 75000,
    });
  });

  it('una nota en dólares rebaja la factura en dólares con el tipo de la fecha de recepción de la nota', async () => {
    const factura = enDolares({ retencionesCentavos: 0, retencionesEnMonedaCentavos: 0 });
    await recibir.ejecutar(operador, factura);
    const nota = enDolares({
      tipo: 'nota_de_credito',
      documentoAfectadoId: factura.documentoId,
      totalCentavos: 37500,
      totalEnMonedaCentavos: 5000,
      retencionesCentavos: 0,
      retencionesEnMonedaCentavos: 0,
    });

    await recibir.ejecutar(operador, nota);

    expect(aplicaciones.lista).toHaveLength(1);
    expect(aplicaciones.lista[0]).toMatchObject({ montoCentavos: 5000, moneda: 'USD' });
    expect(aplicaciones.datos[0]).toMatchObject({ forma: 'automatica', tipoDeCambio: '7.6' });
    expect(tipos.pedidos).toContainEqual({ moneda: 'USD', fecha: '2026-03-10' });
  });

  it('una nota en quetzales no pide ningún tipo de cambio', async () => {
    const factura = enDolares({ moneda: 'GTQ', tipoDeCambio: '1' });
    delete factura.totalEnMonedaCentavos;
    delete factura.retencionesEnMonedaCentavos;
    await recibir.ejecutar(operador, factura);

    await recibir.ejecutar(operador, {
      ...factura,
      documentoId: crypto.randomUUID(),
      tipo: 'nota_de_credito',
      documentoAfectadoId: factura.documentoId,
      totalCentavos: 10000,
    });

    expect(aplicaciones.datos[0]).toMatchObject({ tipoDeCambio: '1' });
    expect(tipos.pedidos).toEqual([]);
  });
});
