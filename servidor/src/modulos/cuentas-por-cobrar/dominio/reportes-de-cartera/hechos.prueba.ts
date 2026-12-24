import { describe, expect, it } from 'vitest';
import { armarCastigos, type CastigoDelPeriodo } from './castigos.js';
import { armarCobrosRealizados, type CobroDelPeriodo } from './cobros-realizados.js';
import { armarEstadoDeCuenta } from './estado-de-cuenta.js';
import { rangoDelReporte } from './rango.js';
import { hecho } from './reportes-de-cartera.soporte.js';

const marzo = { desde: '2026-03-01', hasta: '2026-03-31' };
const opciones = { ...marzo, clase: 'todas' as const, mostrarAnulados: false };

describe('estado de cuenta', () => {
  const hechos = [
    hecho({ fecha: '2026-02-01', montoCentavos: 10000 }),
    hecho({ fecha: '2026-03-05', concepto: 'cobro', montoCentavos: -4000 }),
    hecho({ llave: 'x', fecha: '2026-03-06', montoCentavos: 700, clase: 'control' }),
    hecho({ llave: 'x', fecha: '2026-03-07', montoCentavos: -700, clase: 'control', esAnulacion: true }),
    hecho({ fecha: '2026-04-01', montoCentavos: 99999 }),
  ];

  it('parte del saldo anterior, corre el saldo y oculta lo anulado dentro del rango', () => {
    const estado = armarEstadoDeCuenta(hechos, opciones);
    expect(estado).toMatchObject({ saldoAnteriorCentavos: 10000, saldoFinalCentavos: 6000 });
    expect(estado.lineas.map((l) => [l.cargoCentavos, l.abonoCentavos, l.saldoCentavos])).toEqual([[0, 4000, 6000]]);
  });

  it('puede mostrarlos, y lo anulado de antes del rango siempre sale', () => {
    expect(armarEstadoDeCuenta(hechos, { ...opciones, mostrarAnulados: true }).lineas).toHaveLength(3);
    const despues = armarEstadoDeCuenta(hechos, { ...opciones, desde: '2026-03-07' });
    expect(despues.lineas.map((l) => [l.esAnulacion, l.saldoCentavos])).toEqual([[true, 6000]]);
  });

  it('con filtro de clase dice lo que queda fuera', () => {
    const estado = armarEstadoDeCuenta(hechos.slice(0, 3), { ...opciones, clase: 'formal' });
    expect(estado).toMatchObject({ saldoFinalCentavos: 6000, excluidoCentavos: 700 });
  });
});

describe('estado de cuenta: pares entre clases', () => {
  const par = { concepto: 'cruce' as const, fecha: '2026-03-08' };
  const hechos = [
    hecho({ fecha: '2026-03-02', concepto: 'cobro', clase: 'control', montoCentavos: -5000 }),
    hecho({ fecha: '2026-03-04', montoCentavos: 5000 }),
    hecho({ ...par, clase: 'control', montoCentavos: 5000 }),
    hecho({ ...par, clase: 'formal', montoCentavos: -5000 }),
  ];

  it('con «Todas» no salen ni suman, y al pie va el saldo de cada clase', () => {
    const estado = armarEstadoDeCuenta(hechos, opciones);
    expect(estado.lineas.map((l) => l.concepto)).toEqual(['cobro', 'documento']);
    expect(estado).toMatchObject({ cargosCentavos: 5000, abonosCentavos: 5000, saldoFinalCentavos: 0 });
    expect(estado.saldoPorClase).toEqual({ formalCentavos: 0, controlCentavos: 0 });
    expect(estado.excluidoCentavos).toBeNull();
  });

  it('Excel sí los lleva, sin contarlos como cargos ni abonos', () => {
    const estado = armarEstadoDeCuenta(hechos, { ...opciones, conPares: true });
    expect(estado.lineas).toHaveLength(4);
    expect(estado).toMatchObject({ cargosCentavos: 5000, abonosCentavos: 5000 });
    expect(estado.lineas.map((l) => l.saldoCentavos)).toEqual([-5000, 0, 5000, 0]);
  });

  it('en cada clase el saldo cuadra y formal más control es «Todas»', () => {
    const final = (clase: 'formal' | 'control') => armarEstadoDeCuenta(hechos, { ...opciones, clase });
    expect([final('formal').saldoFinalCentavos, final('control').saldoFinalCentavos]).toEqual([0, 0]);
    expect(final('formal').lineas.map((l) => l.concepto)).toEqual(['documento', 'cruce']);
  });

  it('sin movimientos de las dos clases no hay saldo por clase', () => {
    expect(armarEstadoDeCuenta(hechos.slice(1, 2), opciones).saldoPorClase).toBeNull();
  });
});

const cobro = (cambios: Partial<CobroDelPeriodo>): CobroDelPeriodo => ({
  id: crypto.randomUUID(),
  clienteId: 'c1',
  clienteNombre: 'Ana',
  nit: null,
  fecha: '2026-03-10',
  numero: '1',
  clase: 'formal',
  forma: 'deposito',
  medio: 'transferencia',
  cuentaBancariaId: 'b1',
  cuentaBancaria: 'Monetaria',
  montoCentavos: 1000,
  retenidoCentavos: 0,
  aplicadoFormalCentavos: 600,
  aplicadoControlCentavos: 0,
  devueltoCentavos: 0,
  devueltoDeChequesFormalCentavos: 0,
  devueltoDeChequesControlCentavos: 0,
  fechaDeBaja: null,
  estado: 'vigente',
  motivoDeBaja: null,
  motivo: null,
  documentos: null,
  registradoPor: null,
  ...cambios,
});

describe('cobros realizados', () => {
  const anulado = { estado: 'anulado' as const };
  const cobros = [
    cobro({}),
    cobro({ clase: 'control', forma: 'caja', aplicadoFormalCentavos: 0, aplicadoControlCentavos: 1000 }),
    cobro({ ...anulado, fechaDeBaja: '2026-03-20', montoCentavos: 5000 }),
    cobro({ ...anulado, fecha: '2026-02-10', fechaDeBaja: '2026-03-02' }),
    cobro({ ...anulado, fechaDeBaja: '2026-04-02', montoCentavos: 200, aplicadoFormalCentavos: 0 }),
  ];

  it('cuenta lo del período que seguía vigente al final y lista aparte lo anulado en él', () => {
    const reporte = armarCobrosRealizados(cobros, { ...marzo, clase: 'todas' });
    expect(reporte.cobros).toHaveLength(3);
    expect(reporte.anulados).toHaveLength(2);
    expect(reporte.totales).toMatchObject({
      cobradoCentavos: 2200,
      aplicadoFormalCentavos: 600,
      aplicadoControlCentavos: 1000,
      saldoAFavorFormalCentavos: 600,
      saldoAFavorControlCentavos: 0,
    });
    expect(reporte.totales.porForma).toEqual([
      { concepto: 'deposito', montoCentavos: 1200 },
      { concepto: 'caja', montoCentavos: 1000 },
    ]);
  });

  it('con filtro de clase imprime lo excluido', () => {
    const reporte = armarCobrosRealizados(cobros, { ...marzo, clase: 'control' });
    expect(reporte).toMatchObject({ excluidoCentavos: 1200, totales: { cobradoCentavos: 1000 } });
  });

  const cruzado = cobro({ clase: 'control', aplicadoFormalCentavos: 300, aplicadoControlCentavos: 200 });
  const retenciones = cobro({
    montoCentavos: 0,
    retenidoCentavos: 50,
    aplicadoFormalCentavos: 0,
    forma: 'solo_retenciones',
  });

  it('cobrado de una clase es lo aplicado a ella más lo libre y devuelto de sus recibos', () => {
    const de = (clase: 'formal' | 'control') => armarCobrosRealizados([cruzado, retenciones], { ...marzo, clase });
    expect(de('formal').cobros.map((c) => [c.montoCentavos, c.deLaClaseCentavos])).toEqual([
      [1000, 300],
      [0, 0],
    ]);
    expect(de('formal').totales).toMatchObject({
      cobradoCentavos: 300,
      retenidoCentavos: 50,
      aplicadoControlCentavos: 0,
    });
    expect(de('control').cobros).toHaveLength(1);
    expect(de('control').totales).toMatchObject({
      cobradoCentavos: 700,
      retenidoCentavos: 0,
      aplicadoControlCentavos: 200,
      saldoAFavorControlCentavos: 500,
      saldoAFavorFormalCentavos: 0,
    });
  });

  it('forma, medio y cuenta también dicen cuánto dejan fuera, aunque sea cero', () => {
    const porForma = armarCobrosRealizados(cobros, { ...marzo, clase: 'todas', forma: 'caja' });
    expect(porForma).toMatchObject({ excluidoCentavos: 1200, totales: { cobradoCentavos: 1000 } });
    const porCuenta = armarCobrosRealizados(cobros, { ...marzo, clase: 'todas', cuentaBancariaId: 'b1' });
    expect(porCuenta.excluidoCentavos).toBe(0);
    expect(armarCobrosRealizados(cobros, { ...marzo, clase: 'todas' }).excluidoCentavos).toBeNull();
  });
});

describe('castigos, recuperaciones y rango', () => {
  const castigo = (cambios: Partial<CastigoDelPeriodo>): CastigoDelPeriodo => ({
    ...{ id: crypto.randomUUID(), clienteId: 'c1', clienteNombre: 'Ana', nit: null },
    ...{ tipo: 'castigo', numero: '1/2026', fecha: '2026-03-10', clase: 'formal', documento: 'A-1' },
    ...{ causa: 'insolvencia', regimenIsr: 'utilidades', montoCentavos: 1000, motivo: 'Quebró' },
    ...{ respaldo: 'Demanda 1', fechaDeAnulacion: null },
    ...cambios,
  });

  it('suma lo que contaba al final del período', () => {
    const filas = [
      castigo({}),
      castigo({ tipo: 'recuperacion', montoCentavos: 300 }),
      castigo({ fechaDeAnulacion: '2026-03-12' }),
      castigo({ fechaDeAnulacion: '2026-04-12', montoCentavos: 50, clase: 'control' }),
    ];
    const reporte = armarCastigos(filas, { ...marzo, clase: 'formal' });
    expect(reporte.totales).toEqual({ castigadoCentavos: 1000, recuperadoCentavos: 300 });
    expect(reporte.excluido).toEqual({ castigadoCentavos: 50, recuperadoCentavos: 0 });
  });

  it('el rango es el mes de hoy por omisión, ordenado y de hasta 24 meses', () => {
    expect(rangoDelReporte({}, '2026-03-20')).toEqual({ desde: '2026-03-01', hasta: '2026-03-20' });
    expect(() => rangoDelReporte({ desde: '2026-04-01' }, '2026-03-20')).toThrow('posterior');
    expect(() => rangoDelReporte({ desde: '2024-03-20' }, '2026-03-20')).toThrow('24 meses');
    expect(rangoDelReporte({ desde: '2024-03-21' }, '2026-03-20').desde).toBe('2024-03-21');
  });
});
