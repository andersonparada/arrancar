import { beforeEach, describe, expect, it } from 'vitest';
import { MonedaNoDisponible, TipoAnteriorSinConfirmar } from '../../../../core/monedas/dominio/errores.js';
import { CorreccionDeIvaExcedida } from '../../../dominio/errores-de-calculo.js';
import { NotaSuperaLaFactura } from '../../../dominio/errores-de-documento.js';
import { CombustibleEnMonedaExtranjera, MonedaDistintaALaFactura } from '../../../dominio/errores-de-moneda.js';
import {
  combustibleId,
  conceptoId,
  crearEscenario,
  operador,
  proveedorId,
  solicitud,
} from '../../../pruebas/escenario-de-documentos-en-memoria.soporte.js';
import type { SolicitudSinResolver } from '../../dto/solicitud-de-documento.js';
import { PrevisualizarDocumento } from './previsualizar-documento.js';
import { RegistrarDocumento } from './registrar-documento.js';

let e = crearEscenario();

const enDolares = (cambios: Partial<SolicitudSinResolver> = {}) => solicitud({ moneda: 'USD', ...cambios });
const registrar = (cambios: Partial<SolicitudSinResolver> = {}) =>
  new RegistrarDocumento(e.dependencias).ejecutar(operador, {
    solicitud: enDolares(cambios),
    puedeAjustarRetenciones: false,
  });

beforeEach(() => {
  e = crearEscenario();
  e.monedas.codigos = ['USD'];
  e.tiposDeCambio.tipos.set('USD', { referencia: '7.5' });
});

describe('registrar un documento en moneda extranjera', () => {
  it('convierte la línea al tipo de la emisión y calcula el IVA sobre los quetzales', async () => {
    const { documento } = await registrar();

    expect(documento).toMatchObject({ moneda: 'USD', tipoDeCambio: '7.5', fechaDelTipoDeCambio: '2026-10-01' });
    expect(documento.totalEnMoneda).toBe('1120.00');
    expect(documento.totales).toMatchObject({ total: '8400.00', base: '7500.00', iva: '900.00' });
    expect(documento.lineas[0]).toMatchObject({ totalEnMoneda: '1120.00', total: '8400.00' });
  });

  it('manda al destino la moneda, el tipo, el total en moneda y los quetzales de siempre', async () => {
    await registrar();

    expect(e.destinos.recibidos[0]).toMatchObject({
      moneda: 'USD',
      tipoDeCambio: '7.5',
      fechaDelTipoDeCambio: '2026-10-01',
      totalCentavos: 840000,
      totalEnMonedaCentavos: 112000,
    });
  });

  it('el documento en quetzales lleva su total como total en moneda', async () => {
    const { documento } = await new RegistrarDocumento(e.dependencias).ejecutar(operador, {
      solicitud: solicitud(),
      puedeAjustarRetenciones: false,
    });

    expect(documento).toMatchObject({ moneda: 'GTQ', tipoDeCambio: '1', fechaDelTipoDeCambio: null });
    expect(documento.totalEnMoneda).toBe(documento.totales.total);
    expect(e.destinos.recibidos[0]).toMatchObject({ moneda: 'GTQ', totalEnMonedaCentavos: 112000 });
  });

  it('el total en quetzales es la conversión del total de la factura aunque las líneas redondeen distinto', async () => {
    e.tiposDeCambio.tipos.set('USD', { referencia: '7.65432' });
    const linea = (total: string) => ({
      conceptoId,
      descripcion: null,
      tipo: null,
      esActivoFijo: null,
      esInventario: null,
      combustibleId: null,
      galones: null,
      total,
      exento: null,
    });

    const { documento } = await registrar({ lineas: [linea('33.33'), linea('33.33'), linea('33.34')] });

    expect(documento.totalEnMoneda).toBe('100.00');
    expect(documento.totales.total).toBe('765.43');
  });

  it('el IVA de la FEL, que viene en la moneda de la factura, se pasa a quetzales', async () => {
    const { documento } = await registrar({ ivaDeLaFel: '120.00' });

    expect(documento.totales.iva).toBe('900.00');
  });

  it('el IVA de la FEL se aparta del calculado hasta la tolerancia de la moneda de la factura, no de Q0.05', async () => {
    const { documento } = await registrar({ ivaDeLaFel: '119.99' });

    expect(documento.totales.iva).toBe('899.93');
  });

  it('la tolerancia del IVA de la FEL en dólares también tiene tope', async () => {
    await expect(registrar({ ivaDeLaFel: '119.90' })).rejects.toThrow(CorreccionDeIvaExcedida);
  });

  it('la vista previa convierte igual y no guarda nada', async () => {
    const { documento } = await new PrevisualizarDocumento(e.dependencias).ejecutar(operador, {
      solicitud: enDolares(),
      puedeAjustarRetenciones: false,
    });

    expect(documento).toMatchObject({ id: null, moneda: 'USD', totalEnMoneda: '1120.00' });
    expect(e.repositorio.agregados).toHaveLength(0);
  });
});

describe('qué moneda y qué tipo se aceptan', () => {
  it('rechaza una moneda que no está disponible (o con Multimoneda apagado)', async () => {
    e.monedas.codigos = [];

    await expect(registrar()).rejects.toThrow(MonedaNoDisponible);
    expect(e.repositorio.agregados).toHaveLength(0);
  });

  it('con Multimoneda apagado el quetzal sigue funcionando', async () => {
    e.monedas.codigos = [];

    const { documento } = await new RegistrarDocumento(e.dependencias).ejecutar(operador, {
      solicitud: solicitud(),
      puedeAjustarRetenciones: false,
    });

    expect(documento.moneda).toBe('GTQ');
  });

  it('un tipo anterior por falta de publicación pide confirmación; confirmado, se usa y avisa', async () => {
    e.tiposDeCambio.tipos.set('USD', {
      referencia: '7.4',
      fechaDelTipo: '2026-09-29',
      motivoDelAnterior: 'falta_publicacion',
    });

    await expect(registrar()).rejects.toThrow(TipoAnteriorSinConfirmar);
    const { documento, avisos } = await registrar({ confirmarTipoAnterior: true });

    expect(documento).toMatchObject({ tipoDeCambio: '7.4', fechaDelTipoDeCambio: '2026-09-29' });
    expect(avisos).toContain('No hay tipo de cambio publicado para el 2026-10-01; se usó el del 2026-09-29.');
  });

  it('el tipo del último día publicado de un día sin cálculo no pide confirmación', async () => {
    e.tiposDeCambio.tipos.set('USD', {
      referencia: '7.4',
      fechaDelTipo: '2026-09-30',
      motivoDelAnterior: 'dia_sin_calculo',
    });

    const { documento } = await registrar();

    expect(documento.fechaDelTipoDeCambio).toBe('2026-09-30');
  });

  it('rechaza el combustible en un documento extranjero', async () => {
    const lineaConCombustible = {
      conceptoId,
      descripcion: null,
      tipo: 'bien' as const,
      esActivoFijo: null,
      esInventario: null,
      combustibleId,
      galones: '10',
      total: '100.00',
      exento: null,
    };

    await expect(registrar({ lineas: [lineaConCombustible] })).rejects.toThrow(CombustibleEnMonedaExtranjera);
  });
});

describe('notas en moneda extranjera', () => {
  const facturaId = crypto.randomUUID();
  const factura = (moneda?: string) => ({
    id: facturaId,
    tipo: 'factura' as const,
    estado: 'vigente' as const,
    proveedorId,
    destino: 'cuentas-por-pagar' as const,
    motivoSinCredito: null,
    regimenIvaDeLaEmpresa: 'general' as const,
    fechaEmision: '2026-10-01',
    muestraEnReportesSat: true,
    ...(moneda && { moneda }),
    total: 840000,
    iva: 90000,
    totalDeNotasDeCredito: 0,
    ivaDeNotasDeCredito: 0,
    totalDeNotasDeDebito: 0,
    ivaDeNotasDeDebito: 0,
  });
  const nota = (cambios: Partial<SolicitudSinResolver> = {}) =>
    registrar({ tipo: 'nota_de_credito', documentoAfectadoId: facturaId, serie: 'N', numero: '9', ...cambios });

  it('una nota en dólares sobre una factura en dólares se registra', async () => {
    e.consultas.facturas.set(facturaId, factura('USD'));

    const { documento } = await nota({ lineas: [{ ...enDolares().lineas[0]!, total: '560.00' }] });

    expect(documento).toMatchObject({ moneda: 'USD', totalEnMoneda: '560.00' });
    expect(documento.totales.total).toBe('4200.00');
  });

  it('la nota debe ser de la misma moneda que su factura', async () => {
    e.consultas.facturas.set(facturaId, factura('GTQ'));

    await expect(nota()).rejects.toThrow(MonedaDistintaALaFactura);
  });

  it('una factura sin moneda (del sistema anterior) cuenta como quetzales', async () => {
    e.consultas.facturas.set(facturaId, factura());

    await expect(nota()).rejects.toThrow(MonedaDistintaALaFactura);
  });

  it('el tope se mide en la moneda de la factura: anularla completa con un tipo mayor se acepta', async () => {
    e.consultas.facturas.set(facturaId, {
      ...factura('USD'),
      total: 700000,
      iva: 75000,
      enMoneda: { total: 100000, totalDeNotasDeCredito: 0, totalDeNotasDeDebito: 0 },
    });

    const { documento } = await nota({ lineas: [{ ...enDolares().lineas[0]!, total: '1000.00' }] });

    expect(documento).toMatchObject({ moneda: 'USD', totalEnMoneda: '1000.00' });
    expect(documento.totales.total).toBe('7500.00');
  });

  it('una nota que pasa la factura en dólares se rechaza', async () => {
    e.consultas.facturas.set(facturaId, {
      ...factura('USD'),
      enMoneda: { total: 100000, totalDeNotasDeCredito: 0, totalDeNotasDeDebito: 0 },
    });

    await expect(nota({ lineas: [{ ...enDolares().lineas[0]!, total: '1000.01' }] })).rejects.toThrow(
      NotaSuperaLaFactura,
    );
  });
});
