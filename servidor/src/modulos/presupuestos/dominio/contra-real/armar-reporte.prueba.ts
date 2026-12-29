import { describe, expect, it } from 'vitest';
import { armarContraReal } from './armar-reporte.js';
import { ocultarDetalles } from './detalle-reservado.js';
import type { DatosDelReporte, Fuentes, RubroDelReporte } from './entrada.js';
import { fuentesSegun } from './fuentes.js';
import { medidasDe } from './medidas-de-linea.js';

const rubro = (id: string, cambios: Partial<RubroDelReporte> = {}): RubroDelReporte => ({
  ...{ id, nombre: id, grupo: null, orden: 1, mide: 'gasto', cuentaIds: [`cuenta-${id}`], conceptoIds: [] },
  ...cambios,
});

const renglon = (rubroId: string, mes: string, quetzales: number) => ({
  ...{ rubroId, mes },
  originalCentavos: quetzales * 100,
  vigenteCentavos: quetzales * 100,
});

const cuenta = (id: string, rubroContable = 'gastos_de_administracion') => ({
  ...{ id, nombre: id, rubroContable },
  naturaleza: 'deudora' as const,
});

const CONTABLE: Fuentes = { gasto: 'contabilidad', ingreso: 'contabilidad', compra: 'libro', inversion: 'libro' };

const datos = (cambios: Partial<DatosDelReporte> = {}): DatosDelReporte => ({
  periodo: { mesInicial: '2027-01-01', meses: 12 },
  fuentes: CONTABLE,
  rubros: [rubro('gasto')],
  renglones: [renglon('gasto', '2027-12-01', 60000)],
  cuentas: [cuenta('cuenta-gasto')],
  contable: [],
  compras: [],
  sinContabilizar: [],
  siembras: null,
  conCultivos: false,
  conInventarios: false,
  ...cambios,
});

const movimiento = (quetzales: number, mes: string, columna: 'mes' | 'apertura' | 'ajuste' = 'mes') => ({
  ...{ cuentaId: 'cuenta-gasto', mes, columna },
  centavos: quetzales * 100,
});

const filaDe = (entrada: DatosDelReporte) => armarContraReal(entrada).secciones[0]!.rubros[0]!;

describe('presupuesto contra real', () => {
  const contable = [
    movimiento(55000, '2027-11-01'),
    movimiento(3000, '2027-12-01', 'ajuste'),
    movimiento(500, '2027-01-01', 'apertura'),
  ];

  it('el ajuste de cierre suma en el año sin tocar diciembre, y lo traído al iniciar va aparte', () => {
    const fila = filaDe(datos({ contable }));

    expect(fila).toMatchObject({ real: '58500.00', disponible: '1500.00' });
    expect(fila.traidoAlIniciar).toEqual([{ anio: 2027, monto: '500.00', sumaEnElTotal: true }]);
    expect(fila.ajustes).toEqual([{ anio: 2027, monto: '3000.00', sumaEnElTotal: true }]);
    expect(fila.porMes.at(-1)).toMatchObject({ mes: '2027-12-01', presupuesto: '60000.00', real: '0.00' });
  });

  it('sin el año entero, el ajuste se muestra y no resta disponible', () => {
    const periodo = { mesInicial: '2027-11-01', meses: 6 };
    const fila = filaDe(datos({ periodo, contable: contable.slice(0, 2) }));

    expect(fila.ajustes).toEqual([{ anio: 2027, monto: '3000.00', sumaEnElTotal: false }]);
    expect(fila).toMatchObject({ real: '55000.00', disponible: '5000.00' });
  });

  it('lo que trajo la apertura de un enero que no está presupuestado se muestra y no resta', () => {
    const periodo = { mesInicial: '2027-02-01', meses: 12 };
    const renglones = [renglon('gasto', '2027-02-01', 120000)];
    const cuentas = [cuenta('cuenta-gasto'), cuenta('intereses', 'gastos_financieros')];
    const apertura = movimiento(8000, '2027-02-01', 'apertura');
    const contable = [apertura, movimiento(10000, '2027-02-01'), { ...apertura, cuentaId: 'intereses' }];
    const reporte = armarContraReal(datos({ periodo, renglones, cuentas, contable }));
    const aparte = [{ anio: 2027, monto: '8000.00', sumaEnElTotal: false }];

    expect(reporte.secciones[0]!.rubros[0]).toMatchObject({ real: '10000.00', disponible: '110000.00' });
    expect(reporte.secciones[0]!.rubros[0]!.traidoAlIniciar).toEqual(aparte);
    expect(reporte.secciones[0]!.sinRubro).toMatchObject({
      ...{ real: '0.00', traidoAlIniciar: aparte },
      detalle: [{ id: 'intereses', monto: '0.00' }],
    });
  });

  it('el detalle de lo que no tiene rubro pide el permiso de su módulo; los totales no', () => {
    const cuentas = [cuenta('intereses', 'gastos_financieros'), cuenta('costo', 'costo_de_ventas')];
    const contable = cuentas.map(({ id }) => ({ ...movimiento(100, '2027-02-01'), cuentaId: id }));
    const reporte = armarContraReal(datos({ cuentas, contable }));
    const leer = (...permisos: string[]) =>
      ocultarDetalles(reporte, { fuentes: CONTABLE, permisos: new Set(permisos) });

    const sin = leer('libro-de-compras.documentos.ver');
    expect(sin.secciones[0]!.sinRubro).toMatchObject({ real: '100.00', detalle: [], detalleOculto: true });
    expect(sin.costoDeLoVendido).toMatchObject({ real: '100.00', detalle: [], detalleOculto: true });
    expect(leer('contabilidad.reportes.ver')).toEqual(reporte);
  });

  it('con el gasto fijado en el Libro y Contabilidad encendida, el ingreso se compara y el aviso lo dice', () => {
    const fuentes = fuentesSegun('libro_de_compras', new Set(['contabilidad', 'libro-de-compras']));
    const cuentas = [cuenta('cuenta-venta', 'ingresos_ordinarios'), cuenta('cuenta-gasto')];
    const contable = [{ ...movimiento(-900, '2027-02-01'), cuentaId: 'cuenta-venta' }, movimiento(700, '2027-02-01')];
    const rubros = [rubro('venta', { mide: 'ingreso' })];
    const reporte = armarContraReal(datos({ fuentes, rubros, cuentas, contable, renglones: [] }));

    expect(reporte.secciones).toHaveLength(1);
    expect(reporte.secciones[0]!.rubros[0]).toMatchObject({ motivoSinComparar: null, real: '900.00' });
    expect(reporte.avisos).toEqual(['gasto_del_libro_por_aprobacion', 'compras_sin_documento']);
  });

  const abono = { conceptoId: 'abono', concepto: 'Abono', mes: '2027-03-01', centavos: 500000, anterior: false };
  const compraSinMarca = [{ ...abono, medida: 'gasto' as const, sinMarcas: true }];
  const LIBRO: Fuentes = { gasto: 'libro', ingreso: null, compra: 'libro', inversion: 'libro' };
  const paraGuardar = rubro('bodega', { mide: 'compra', cuentaIds: [], conceptoIds: ['abono'] });
  const conBodega = (rubros: RubroDelReporte[], conInventarios = false) =>
    armarContraReal(datos({ fuentes: LIBRO, rubros, renglones: [], compras: compraSinMarca, conInventarios }));

  it('sin Inventarios, lo que lleva un rubro de compra se compra y no queda «Sin rubro» en gastos', () => {
    const reporte = conBodega([paraGuardar]);

    expect(reporte.secciones.map(({ mide }) => mide)).toEqual(['compra']);
    expect(reporte.secciones[0]!.rubros[0]).toMatchObject({ real: '5000.00' });
  });

  it('si además lo lleva un rubro de gasto, sale en las dos secciones; con Inventarios, solo en gastos', () => {
    const gasto = rubro('gasto', { cuentaIds: [], conceptoIds: ['abono'] });
    const sinInventarios = conBodega([gasto, paraGuardar]);
    const conInventarios = conBodega([gasto, paraGuardar], true);

    expect(sinInventarios.secciones.map((s) => s.rubros[0]!.real)).toEqual(['5000.00', '5000.00']);
    expect(conInventarios.secciones.map(({ mide }) => mide)).toEqual(['gasto']);
  });

  it('el aviso de compras sin documento solo sale si algo se lee de las compras anotadas', () => {
    expect(armarContraReal(datos()).avisos).toEqual([]);
    expect(armarContraReal(datos({ rubros: [paraGuardar] })).avisos).toEqual(['compras_sin_documento']);
  });

  it('lo facturado sin contabilizar va a la cuenta de su enlace y baja el disponible', () => {
    const sinContabilizar = [{ conceptoId: 'x', cuentaId: 'cuenta-gasto', centavos: 400000 }];
    const fila = filaDe(datos({ contable: [movimiento(3000, '2027-03-01')], sinContabilizar }));

    expect(fila).toMatchObject({ facturadoSinContabilizar: '4000.00', disponible: '53000.00' });
  });

  it('un gasto de Contabilidad sin cuenta no muestra cero: avisa', () => {
    const fila = filaDe(datos({ rubros: [rubro('gasto', { cuentaIds: [], conceptoIds: ['c'] })] }));

    expect(fila).toMatchObject({ motivoSinComparar: 'sin_cuenta', real: null, disponible: null });
  });

  it('lo que no tiene rubro y el costo de lo vendido van aparte, con sus cuentas', () => {
    const cuentas = [cuenta('cuenta-gasto'), cuenta('intereses', 'gastos_financieros')];
    const sueltas = [
      { ...movimiento(1600, '2027-02-01'), cuentaId: 'intereses' },
      { ...movimiento(2400, '2027-02-01'), cuentaId: 'costo' },
    ];
    const reporte = armarContraReal(
      datos({ cuentas: [...cuentas, cuenta('costo', 'costo_de_ventas')], contable: sueltas }),
    );

    expect(reporte.secciones[0]!.sinRubro).toMatchObject({ real: '1600.00', detalle: [{ id: 'intereses' }] });
    expect(reporte.costoDeLoVendido).toMatchObject({ real: '2400.00' });
  });

  it('las siembras se informan por mes y no restan disponible', () => {
    const siembras = [{ mes: '2027-03-01', clase: 'insumos' as const, centavos: 168000 }];
    const reporte = armarContraReal(datos({ siembras, conCultivos: true }));

    expect(reporte.siembras).toMatchObject({ insumos: '1680.00', manoDeObra: '0.00' });
    expect(reporte.secciones[0]!.rubros[0]).toMatchObject({ real: '0.00', disponible: '60000.00' });
    expect(reporte.avisos).toContain('jornales_de_siembra_aparte');
  });
});

describe('de dónde sale lo real', () => {
  const activos = (...modulos: string[]) => new Set(modulos);

  it('manda lo que se fijó al aprobar mientras su módulo siga encendido', () => {
    const todos = activos('contabilidad', 'libro-de-compras');

    expect(fuentesSegun('libro_de_compras', todos).gasto).toBe('libro');
    expect(fuentesSegun('contabilidad', activos('libro-de-compras')).gasto).toBe('libro');
    expect(fuentesSegun(null, todos).gasto).toBe('contabilidad');
    const nada = { gasto: null, ingreso: null, compra: null, inversion: null };
    expect(fuentesSegun('ninguna', activos())).toEqual(nada);
  });

  it('el inventario en el puente es compra y no gasto; sin puente es las dos, sin sumarse', () => {
    const linea = { esActivoFijo: false, esInventario: true, intereses: false };

    expect(medidasDe({ ...linea, enPuente: true })).toEqual(['compra']);
    expect(medidasDe({ ...linea, enPuente: false })).toEqual(['gasto', 'compra']);
    expect(medidasDe({ ...linea, enPuente: true, intereses: true })).toEqual(['gasto']);
    expect(medidasDe({ ...linea, esActivoFijo: true, enPuente: false })).toEqual(['inversion']);
  });
});
