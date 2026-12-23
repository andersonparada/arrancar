import { describe, expect, it } from 'vitest';
import type { ContextoDeReglas, EventoParaRegla, PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDeMarcaDeInventarioCambiada } from './libro-de-compras-marca.js';
import { ReglaDeDocumentoRegistrado } from './libro-de-compras-registrado.js';

const contexto: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set([2025]),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};

const evento = (nombre: string, version: number, datos: object): EventoParaRegla => ({
  id: 'e',
  nombre,
  version,
  datos,
  ocurridoEn: new Date('2026-03-01'),
});

const linea = (enPuenteDeInventario: boolean, ivaNoAcreditableCentavos = 0) => ({
  numero: 1,
  conceptoId: 'c',
  tipo: 'bien',
  esActivoFijo: false,
  ivaCentavos: 120_00,
  ivaNoAcreditableCentavos,
  totalCentavos: 1_120_00,
  enPuenteDeInventario,
});

const compra = (tipo: string, enPuente: boolean, extra: object = {}) => ({
  documentoId: 'd',
  tipo,
  destino: 'cuentas-por-pagar',
  proveedorId: 'p',
  fechaDeEfecto: '2026-03-01',
  serie: null,
  numero: '1',
  totalCentavos: 1_120_00,
  lineas: [linea(enPuente)],
  retenciones: [],
  documentoAfectado: null,
  ...extra,
});

const resumen = (plan: PlanDeHecho) =>
  plan.tipo === 'partida'
    ? plan.partida.lineas.filter((l) => l.debe + l.haber > 0).map((l) => [l.rol, l.debe, l.haber])
    : [];

const registrar = (datos: object, version = 3) =>
  new ReglaDeDocumentoRegistrado().planear(evento('libro-de-compras.documento_registrado', version, datos), contexto);

describe('compra de inventario y puente', () => {
  it('la línea en el puente carga el puente por el costo y el IVA crédito aparte', () => {
    expect(resumen(registrar(compra('factura', true)))).toEqual([
      ['puente_compras_de_inventario', 1_000_00, 0],
      ['iva_credito_fiscal', 120_00, 0],
      ['proveedores', 0, 1_120_00],
    ]);
  });

  it('sin derecho a crédito, el puente recibe el IVA completo', () => {
    const datos = compra('factura', true, { lineas: [linea(true, 120_00)] });

    expect(resumen(registrar(datos))[0]).toEqual(['puente_compras_de_inventario', 1_120_00, 0]);
  });

  it('la versión 2 sigue yendo al gasto', () => {
    expect(resumen(registrar(compra('factura', false), 2))[0]).toEqual(['gasto_por_concepto', 1_000_00, 0]);
  });

  it('la nota de crédito abona el puente aunque el ejercicio de la factura esté cerrado', () => {
    const nota = compra('nota_de_credito', true, { documentoAfectado: { fechaDeEfecto: '2025-05-01' } });

    expect(resumen(registrar(nota))[0]).toEqual(['puente_compras_de_inventario', 0, 1_000_00]);
  });

  const cambio = (haciaElPuente: boolean, esNotaDeCredito = false, extra: object = {}) =>
    new ReglaDeMarcaDeInventarioCambiada().planear(
      evento('libro-de-compras.marca_de_inventario_cambiada', 1, {
        documentoId: 'd',
        lineaId: 'l',
        conceptoId: 'c',
        esNotaDeCredito,
        haciaElPuente,
        costoCentavos: 1_000_00,
        ivaNoAcreditableCentavos: 0,
        fecha: '2026-03-01',
        ...extra,
      }),
      contexto,
    );

  const conIva = { costoCentavos: 1_120_00, ivaNoAcreditableCentavos: 120_00 };

  it.each([
    ['compra', false],
    ['nota de crédito', true],
  ])('en la %s, quitar y poner la marca toca las mismas cuentas al revés, con el IVA aparte', (_, esNota) => {
    const netos = new Map<string, number>();
    for (const hacia of [false, true])
      for (const [rol, debe, haber] of resumen(cambio(hacia, esNota, conIva)))
        netos.set(String(rol), (netos.get(String(rol)) ?? 0) + Number(debe) - Number(haber));

    expect(Object.fromEntries(netos)).toEqual({
      gasto_por_concepto: 0,
      iva_no_acreditable: 0,
      puente_compras_de_inventario: 0,
    });
    expect(resumen(cambio(false, esNota, conIva))).toContainEqual(
      esNota ? ['iva_no_acreditable', 0, 120_00] : ['iva_no_acreditable', 120_00, 0],
    );
  });

  it('al quitar la marca de una nota sobre una factura de un ejercicio cerrado usa otros ingresos', () => {
    const plan = cambio(false, true, { emisionDeLaFacturaAfectada: '2025-05-01' });

    expect(resumen(plan).map(([rol]) => rol)).toEqual(['otros_ingresos', 'puente_compras_de_inventario']);
  });

  it('al ponerla, la nota devuelve al gasto lo que abonó, según dónde quedó', () => {
    const plan = cambio(true, true, { emisionDeLaFacturaAfectada: '2025-05-01' });
    const segun = plan.tipo === 'partida' ? plan.partida.segunElOrigen : undefined;

    expect(resumen(plan).map(([rol]) => rol)).toEqual(['gasto_por_concepto', 'puente_compras_de_inventario']);
    expect(segun).toMatchObject({
      lado: 'debe',
      siElOrigenAbono: { rol: 'otros_ingresos', llave: 'recuperacion_de_costos' },
      avisoDeEjercicioAnterior: 'nota_de_ejercicio_anterior',
    });
  });

  it('quitar la marca pasa el costo del puente al gasto, sin mirar el ejercicio', () => {
    const plan = cambio(false);

    expect(resumen(plan)).toEqual([
      ['gasto_por_concepto', 1_000_00, 0],
      ['puente_compras_de_inventario', 0, 1_000_00],
    ]);
    expect(plan.tipo === 'partida' && [plan.partida.accesoria, plan.partida.segunElOrigen]).toEqual([true, undefined]);
  });

  it('ponerla saca el gasto, que depende de dónde quedó la compra', () => {
    const plan = cambio(true);

    expect(resumen(plan)).toEqual([
      ['puente_compras_de_inventario', 1_000_00, 0],
      ['gasto_por_concepto', 0, 1_000_00],
    ]);
    expect(plan.tipo === 'partida' && plan.partida.segunElOrigen?.ejercicioAnterior[0]?.rol).toBe('otros_ingresos');
  });

  it('en una nota de crédito va al revés', () => {
    expect(resumen(cambio(true, true))).toEqual([
      ['gasto_por_concepto', 1_000_00, 0],
      ['puente_compras_de_inventario', 0, 1_000_00],
    ]);
  });
});

describe('el ejercicio de la factura, con la contabilidad iniciada en julio (INV-5d)', () => {
  const nota = compra('nota_de_credito', false, { documentoAfectado: { fechaDeEfecto: '2026-03-10' } });

  it.each([
    { ejercicio: 'sin cerrar', cerrados: [], cuenta: 'gasto_por_concepto' },
    { ejercicio: 'cerrado', cerrados: [2026], cuenta: 'otros_ingresos' },
  ])('la nota de una factura de marzo, con 2026 $ejercicio, va a $cuenta', ({ cerrados, cuenta }) => {
    const enJulio = { ...contexto, fechaDeInicio: '2026-07-01', ejerciciosCerrados: new Set(cerrados) };
    const sobre = evento('libro-de-compras.documento_registrado', 3, nota);

    const plan = new ReglaDeDocumentoRegistrado().planear(sobre, enJulio);

    expect(resumen(plan)).toContainEqual([cuenta, 0, 1_000_00]);
  });
});

describe('la fecha del cambio de marca (CT-FI)', () => {
  const planDe = (inicioDeLaEmpresa: string | null, extra: object = {}) =>
    new ReglaDeMarcaDeInventarioCambiada().planear(
      evento('libro-de-compras.marca_de_inventario_cambiada', 1, {
        documentoId: 'd',
        lineaId: 'l',
        conceptoId: 'c',
        esNotaDeCredito: false,
        haciaElPuente: false,
        costoCentavos: 1_000_00,
        ivaNoAcreditableCentavos: 0,
        fecha: '2027-01-20',
        ...extra,
      }),
      { ...contexto, inicioDeLaEmpresa, fechaDeInicio: '2027-03-01', ejerciciosCerrados: new Set<number>() },
    );
  const fechaDe = (plan: PlanDeHecho) =>
    plan.tipo === 'partida' ? plan.partida.fechaDelHecho : plan.tipo === 'sin_partida' ? plan.fechaDelHecho : null;

  it.each([
    ['antes del inicio de la empresa, en él y nunca en el contable', '2027-02-01', '2027-02-01'],
    ['el mismo día', '2027-01-20', '2027-01-20'],
    ['después, en su día', '2027-01-01', '2027-01-20'],
    ['sin inicio, en su día', null, '2027-01-20'],
  ])('%s', (_, inicio, esperada) => {
    for (const esNotaDeCredito of [false, true])
      for (const haciaElPuente of [false, true])
        expect(fechaDe(planDe(inicio, { esNotaDeCredito, haciaElPuente }))).toBe(esperada);
  });

  it('sin costo, el hecho sin partida lleva la misma fecha', () => {
    expect(fechaDe(planDe('2027-02-01', { costoCentavos: 0 }))).toBe('2027-02-01');
  });

  it.each([
    ['del libro', 'factura-1', 'gasto_por_concepto'],
    ['del sistema anterior', null, 'otros_ingresos'],
    ['de un evento sin el dato', undefined, 'otros_ingresos'],
  ])('al sacar del puente la nota de una factura %s usa %s', (_, documentoAfectadoId, cuenta) => {
    const datos = { esNotaDeCredito: true, emisionDeLaFacturaAfectada: '2026-12-20', documentoAfectadoId };

    expect(resumen(planDe('2027-02-01', datos)).map(([rol]) => rol)).toContain(cuenta);
  });
});
