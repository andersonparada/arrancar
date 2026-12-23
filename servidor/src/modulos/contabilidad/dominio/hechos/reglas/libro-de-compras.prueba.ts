import { describe, expect, it } from 'vitest';
import type {
  DatosDeBajaDeDocumentoDeCompra,
  DatosDeDocumentoAnulado,
  DatosDeDocumentoRegistrado,
  LineaDeDocumentoRegistrado,
} from '../../../../core/contratos/libro-de-compras.contratos.js';
import { HechoIncompleto, VersionNoSoportada } from '../errores-de-hechos.js';
import type { ContextoDeReglas, EventoParaRegla, LineaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDeDocumentoAnulado, ReglaDeDocumentoEliminado } from './libro-de-compras-bajas.js';
import { ReglaDeDocumentoRegistrado } from './libro-de-compras-registrado.js';

const CONTEXTO: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set(),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};

const linea = (cambios: Partial<LineaDeDocumentoRegistrado> = {}): LineaDeDocumentoRegistrado => ({
  numero: 1,
  conceptoId: 'concepto-1',
  tipo: 'bien',
  esActivoFijo: false,
  esCombustible: false,
  baseCentavos: 100_000,
  ivaCentavos: 12_000,
  ivaNoAcreditableCentavos: 0,
  idpCentavos: 0,
  exentoCentavos: 0,
  otrosImpuestosCentavos: 0,
  totalCentavos: 112_000,
  ...cambios,
});

const documento = (cambios: Partial<DatosDeDocumentoRegistrado> = {}): DatosDeDocumentoRegistrado => ({
  documentoId: 'doc-1',
  tipo: 'factura',
  proveedorId: 'prov-1',
  documentoAfectadoId: null,
  fechaEmision: '2026-03-10',
  totalCentavos: 112_000,
  retencionesCentavos: 0,
  tieneActivoFijo: false,
  empresaId: 'empresa-1',
  destino: 'cuentas-por-pagar',
  fechaDeEfecto: '2026-03-10',
  periodoDelLibro: '2026-03-01',
  regimenIva: 'general',
  regimenIsr: 'utilidades',
  serie: 'A',
  numero: '123',
  nitEmisor: '1234567',
  lineas: [linea()],
  retenciones: [],
  documentoAfectado: null,
  ...cambios,
});

const evento = (datos: object, nombre: string, version = 2): EventoParaRegla => ({
  id: 'evento-1',
  nombre,
  version,
  datos,
  ocurridoEn: new Date('2026-03-10T12:00:00Z'),
});

function lineasDe(plan: PlanDeHecho): LineaPlanificada[] {
  if (plan.tipo !== 'partida') throw new Error('Se esperaba una partida.');
  return plan.partida.lineas;
}

const suma = (lineas: LineaPlanificada[], lado: 'debe' | 'haber') => lineas.reduce((total, l) => total + l[lado], 0);
const registrar = (datos: DatosDeDocumentoRegistrado, contexto = CONTEXTO) =>
  new ReglaDeDocumentoRegistrado().planear(evento(datos, 'libro-de-compras.documento_registrado'), contexto);
const con = (lineas: LineaPlanificada[], rol: string) => lineas.filter((l) => l.rol === rol);

describe('documento registrado en el libro de compras', () => {
  it('una factura de Cuentas por pagar provisiona gasto e IVA contra Proveedores y cuadra', () => {
    const lineas = lineasDe(registrar(documento()));

    expect(con(lineas, 'gasto_por_concepto')[0]).toMatchObject({ llave: 'concepto-1', debe: 100_000 });
    expect(con(lineas, 'iva_credito_fiscal')[0]).toMatchObject({ debe: 12_000 });
    expect(con(lineas, 'proveedores')[0]).toMatchObject({ haber: 112_000, proveedorId: 'prov-1' });
    expect(suma(lineas, 'debe')).toBe(suma(lineas, 'haber'));
  });

  it('con retenciones, el proveedor queda por el neto y cada regla va a su pasivo', () => {
    const datos = documento({
      retenciones: [
        { impuesto: 'iva', regla: 'iva_contribuyente_especial', montoCentavos: 6_000, fecha: '2026-03-10' },
        { impuesto: 'isr', regla: 'isr_factura_especial', montoCentavos: 5_000, fecha: '2026-03-10' },
      ],
    });
    const lineas = lineasDe(registrar(datos));

    expect(con(lineas, 'proveedores')[0]).toMatchObject({ haber: 101_000 });
    expect(con(lineas, 'retencion_por_pagar').map((l) => [l.llave, l.haber])).toEqual([
      ['iva_contribuyente_especial', 6_000],
      ['isr_factura_especial', 5_000],
    ]);
    expect(suma(lineas, 'debe')).toBe(suma(lineas, 'haber'));
  });

  it('el activo fijo carga la puente por el costo completo, sin línea de IVA no acreditable', () => {
    const datos = documento({
      lineas: [linea({ esActivoFijo: true, ivaNoAcreditableCentavos: 12_000 })],
    });
    const lineas = lineasDe(registrar(datos));

    expect(con(lineas, 'puente_compras_de_activos')[0]).toMatchObject({ debe: 112_000 });
    expect(con(lineas, 'iva_no_acreditable')).toHaveLength(0);
    expect(con(lineas, 'iva_credito_fiscal')[0]).toMatchObject({ debe: 0 });
  });

  it('en el gasto normal el IVA no acreditable sigue separado, con el gasto de alternativa', () => {
    const lineas = lineasDe(registrar(documento({ lineas: [linea({ ivaNoAcreditableCentavos: 12_000 })] })));

    expect(con(lineas, 'gasto_por_concepto')[0]).toMatchObject({ debe: 100_000 });
    expect(con(lineas, 'iva_no_acreditable')[0]).toMatchObject({
      debe: 12_000,
      alternativa: { rol: 'gasto_por_concepto' },
    });
  });

  it.each([
    ['abierto', new Set<number>()],
    ['cerrado', new Set([2025])],
  ])('la nota de un activo fijo abona la puente por el costo completo con el ejercicio %s', (_, cerrados) => {
    const datos = documento({
      tipo: 'nota_de_credito',
      documentoAfectado: { documentoId: 'factura-1', fechaDeEfecto: '2025-11-05' },
      lineas: [linea({ esActivoFijo: true, ivaNoAcreditableCentavos: 12_000 })],
    });
    const contexto = { ...CONTEXTO, fechaDeInicio: '2025-01-01', ejerciciosCerrados: cerrados };
    const lineas = lineasDe(registrar(datos, contexto));

    expect(con(lineas, 'puente_compras_de_activos')[0]).toMatchObject({ debe: 0, haber: 112_000 });
    expect(con(lineas, 'iva_no_acreditable')).toHaveLength(0);
    expect(suma(lineas, 'debe')).toBe(suma(lineas, 'haber'));
  });

  it('una factura con líneas de activo, de inventario y de gasto cuadra', () => {
    const datos = documento({
      lineas: [
        linea({ esActivoFijo: true, ivaNoAcreditableCentavos: 12_000 }),
        linea({ numero: 2, enPuenteDeInventario: true }),
        linea({ numero: 3 }),
      ],
      totalCentavos: 336_000,
    });
    const lineas = lineasDe(registrar(datos));

    expect(con(lineas, 'puente_compras_de_activos')[0]).toMatchObject({ debe: 112_000 });
    expect(con(lineas, 'puente_compras_de_inventario')[0]).toMatchObject({ debe: 100_000 });
    expect(con(lineas, 'gasto_por_concepto')[0]).toMatchObject({ debe: 100_000 });
    expect(suma(lineas, 'debe')).toBe(suma(lineas, 'haber'));
  });

  it('con destino Caja chica o Cuentas por liquidar, el neto queda en documentos por asignar', () => {
    const lineas = lineasDe(registrar(documento({ destino: 'caja-chica' })));

    expect(con(lineas, 'documentos_por_asignar')[0]).toMatchObject({ haber: 112_000, documentoId: 'doc-1' });
    expect(con(lineas, 'proveedores')).toHaveLength(0);
  });

  it('se fecha con la fecha de efecto y lleva el documento como origen', () => {
    const plan = registrar(documento({ fechaDeEfecto: '2026-02-01', fechaEmision: '2026-01-20' }));

    expect(plan).toMatchObject({
      tipo: 'partida',
      partida: {
        fechaDelHecho: '2026-02-01',
        glosa: 'Factura A-123',
        origen: { modulo: 'libro-de-compras.documentos', documentoId: 'doc-1' },
      },
    });
  });

  it('una nota de crédito invierte la factura y el IVA vuelve siempre al crédito fiscal', () => {
    const lineas = lineasDe(registrar(documento({ tipo: 'nota_de_credito' })));

    expect(con(lineas, 'proveedores')[0]).toMatchObject({ debe: 112_000, haber: 0 });
    expect(con(lineas, 'gasto_por_concepto')[0]).toMatchObject({ debe: 0, haber: 100_000 });
    expect(con(lineas, 'iva_credito_fiscal')[0]).toMatchObject({ haber: 12_000 });
    expect(suma(lineas, 'debe')).toBe(suma(lineas, 'haber'));
  });

  it('si el ejercicio de la factura está cerrado, la nota rebaja otros ingresos y, en un activo, su costo (E-2)', () => {
    const datos = documento({
      tipo: 'nota_de_credito',
      documentoAfectado: { documentoId: 'factura-1', fechaDeEfecto: '2025-11-05' },
      lineas: [linea(), linea({ numero: 2, esActivoFijo: true })],
      totalCentavos: 224_000,
    });
    const lineas = lineasDe(registrar(datos, { ...CONTEXTO, ejerciciosCerrados: new Set([2025]) }));

    expect(con(lineas, 'otros_ingresos')[0]).toMatchObject({ haber: 100_000 });
    expect(con(lineas, 'puente_compras_de_activos')[0]).toMatchObject({ haber: 100_000 });
    expect(con(lineas, 'gasto_por_concepto')).toHaveLength(0);
  });

  it('una factura de un año anterior al del inicio contable también cuenta como ejercicio cerrado', () => {
    const datos = documento({
      tipo: 'nota_de_credito',
      documentoAfectado: { documentoId: null, fechaDeEfecto: '2025-12-31' },
    });

    expect(con(lineasDe(registrar(datos)), 'otros_ingresos')).toHaveLength(1);
  });

  it('no sabe leer la versión 1', () => {
    const regla = new ReglaDeDocumentoRegistrado();

    expect(() => regla.planear(evento(documento(), 'libro-de-compras.documento_registrado', 1), CONTEXTO)).toThrow(
      VersionNoSoportada,
    );
  });
});

describe('bajas del libro de compras', () => {
  const anulado = (causa: DatosDeDocumentoAnulado['causa'], periodoDeclarado = false) =>
    new ReglaDeDocumentoAnulado().planear(
      evento(
        {
          documentoId: 'doc-1',
          empresaId: 'e',
          destino: 'cuentas-por-pagar',
          fecha: '2026-04-02',
          causa,
          periodoDeclarado,
        },
        'libro-de-compras.documento_anulado',
      ),
    );

  it('por error de captura se cancela sin veto y, con el período declarado, lo advierte', () => {
    expect(anulado('error_de_captura', true)).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: '2026-04-02',
        cancelacion: { forma: 'cancelar', sinVeto: true, ajustes: { periodoDeclarado: true } },
      },
    });
  });

  it('si el emisor anuló la FEL, se reversa con la fecha de la anulación', () => {
    expect(anulado('fel_anulada_por_el_emisor')).toMatchObject({
      cancelacion: { cancelacion: { forma: 'reversar' } },
    });
  });

  it('eliminar cancela con veto', () => {
    const datos: DatosDeBajaDeDocumentoDeCompra = {
      documentoId: 'doc-1',
      empresaId: 'e',
      destino: 'cuentas-por-pagar',
      fecha: '2026-04-02',
    };
    const plan = new ReglaDeDocumentoEliminado().planear(evento(datos, 'libro-de-compras.documento_eliminado'));

    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { cancelacion: { forma: 'cancelar', sinVeto: false } },
    });
  });

  it('un evento sin versión 2 no se lee', () => {
    expect(() =>
      new ReglaDeDocumentoEliminado().planear(evento({}, 'libro-de-compras.documento_eliminado', 1)),
    ).toThrow(VersionNoSoportada);
  });
});

it('un error esperado de la regla es de Contabilidad (queda en el hecho)', () => {
  expect(new HechoIncompleto('x', 'y').codigo).toBe('hecho_incompleto');
});
