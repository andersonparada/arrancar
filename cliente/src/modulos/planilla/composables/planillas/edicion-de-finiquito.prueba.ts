import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComputoDeFiniquito } from '../../servicios/planillas.api';
import {
  computosPorRecibo,
  datosDeFiniquitoNuevo,
  filasDelComputo,
  finiquitoNuevoAbierto,
  leyendaDeLaSuspension,
  leyendaDelPeriodoSaldado,
  problemasDeFiniquitoNuevo,
  restarDias,
  tituloDelComputo,
} from './edicion-de-finiquito';

beforeEach(() => setActivePinia(createPinia()));

const computo = (extra: Partial<ComputoDeFiniquito> = {}): ComputoDeFiniquito => ({
  reciboId: 'r1',
  prestacion: 'aguinaldo',
  periodoDePrestacion: '2025-12-01',
  computoDesde: '2026-02-02',
  computoHasta: '2026-06-14',
  diasComputados: '133.00',
  ventanaDesde: '2026-02-02',
  ventanaHasta: '2026-06-14',
  metodo: 'promedio',
  baseDeLaVentana: '15960.00',
  salarioUsado: '1330.00',
  salarioAlternativo: null,
  divisorAnual: 365,
  diasDeDerecho: null,
  diasGozados: null,
  diasPendientesIniciales: null,
  diasACuentaDelSaldoInicial: null,
  diasPagados: null,
  calculado: '1330.00',
  yaPagado: '0.00',
  yaPagadoPorCondicion: '0.00',
  saldoInicialAl: null,
  yaPagadoPorSaldoInicial: '0.00',
  pendienteDelSaldoInicial: '0.00',
  cerradoAlCorte: false,
  diasDelSaldoInicial: null,
  diasSuspendidos: null,
  diasDelPromedio: null,
  monto: '1330.00',
  provisionado: '1330.00',
  ...extra,
});

describe('nueva planilla de finiquito', () => {
  it('restarDias no se deja engañar por el cambio de mes ni de año', () => {
    expect(restarDias('2026-03-01', 30)).toBe('2026-01-30');
    expect(restarDias('2026-01-10', 30)).toBe('2025-12-11');
  });

  it('abre con el último mes hasta hoy y, si hay un solo grupo, ya elegido', () => {
    const abierta = finiquitoNuevoAbierto('2026-06-30', 'g1');
    expect(abierta).toMatchObject({ abierta: true, grupoDePagoId: 'g1', desde: '2026-05-31', hasta: '2026-06-30' });
    expect(finiquitoNuevoAbierto('2026-06-30', null).grupoDePagoId).toBeNull();
  });

  it('pide el grupo y las dos fechas, y que el rango no vaya al revés', () => {
    const vacia = { ...finiquitoNuevoAbierto('2026-06-30', null), desde: '', hasta: '' };
    expect(Object.keys(problemasDeFiniquitoNuevo(vacia)).sort()).toEqual(['desde', 'grupoDePagoId', 'hasta']);
    const alReves = { ...finiquitoNuevoAbierto('2026-06-30', 'g'), desde: '2026-06-10', hasta: '2026-06-01' };
    expect(problemasDeFiniquitoNuevo(alReves).hasta).toContain('no puede terminar antes');
  });

  it('manda la fecha de pago y el mes del IGSS vacíos para que el servidor los ponga', () => {
    const datos = datosDeFiniquitoNuevo(finiquitoNuevoAbierto('2026-06-30', 'g1'));
    expect(datos).toEqual({
      grupoDePagoId: 'g1',
      desde: '2026-05-31',
      hasta: '2026-06-30',
      fechaDePago: null,
      mesDeSeguridadSocial: null,
    });
  });
});

describe('cómputo del finiquito', () => {
  it('agrupa por recibo y ordena aguinaldo, Bono 14 y vacaciones', () => {
    const lista = [
      computo({ prestacion: 'vacaciones', periodoDePrestacion: null }),
      computo({ prestacion: 'bono_14', periodoDePrestacion: '2025-07-01' }),
      computo({ reciboId: 'r2' }),
      computo(),
    ];
    const agrupados = computosPorRecibo(lista);
    expect(agrupados.get('r1')?.map((c) => c.prestacion)).toEqual(['aguinaldo', 'bono_14', 'vacaciones']);
    expect([...agrupados.keys()]).toEqual(['r1', 'r2']);
  });

  it('el título de aguinaldo y Bono 14 lleva el período; el de vacaciones no', () => {
    expect(tituloDelComputo(computo())).toContain('Aguinaldo del período desde');
    expect(tituloDelComputo(computo({ prestacion: 'vacaciones', periodoDePrestacion: null }))).toBe('Vacaciones');
  });

  it('explica el período saldado solo si estaba cerrado al corte del saldo inicial', () => {
    expect(leyendaDelPeriodoSaldado(computo())).toBeNull();
    const saldado = computo({ cerradoAlCorte: true, saldoInicialAl: '2026-01-31' });
    expect(leyendaDelPeriodoSaldado(saldado)).toContain('ya estaba cerrado');
    expect(leyendaDelPeriodoSaldado(saldado)).toContain('lo que la empresa declaró');
  });

  it('muestra lo ya pagado por condición y por saldo inicial solo si hay algo, y omite el dinero sin permiso', () => {
    const conPagos = filasDelComputo(
      computo({
        yaPagado: '500.00',
        yaPagadoPorCondicion: '200.00',
        yaPagadoPorSaldoInicial: '300.00',
        pendienteDelSaldoInicial: '50.00',
      }),
    );
    const etiquetas = conPagos.map((f) => f.etiqueta);
    expect(etiquetas).toEqual(
      expect.arrayContaining([
        'Ya pagado',
        'De ello, pagado por su condición',
        'De ello, del saldo inicial',
        'Pendiente declarado en el saldo inicial',
      ]),
    );
    expect(filasDelComputo(computo()).map((f) => f.etiqueta)).not.toContain('Ya pagado');
    const sinMontos = filasDelComputo(
      computo({
        salarioUsado: null,
        calculado: null,
        yaPagado: null,
        yaPagadoPorCondicion: null,
        yaPagadoPorSaldoInicial: null,
        pendienteDelSaldoInicial: null,
      }),
    ).map((f) => f.etiqueta);
    expect(sinMontos).toEqual([
      'Días computados',
      'Período computado',
      'Ventana del promedio',
      'Método',
      'Divisor anual',
    ]);
  });

  it('explica los días suspendidos solo si hubo', () => {
    expect(leyendaDeLaSuspension(computo())).toBeNull();
    const conSuspension = computo({ diasSuspendidos: 21, diasDelPromedio: 91 });
    expect(filasDelComputo(conSuspension)).toContainEqual({ etiqueta: 'Días suspendidos', valor: '21 de 91' });
    expect(leyendaDeLaSuspension(conSuspension)).toContain('no se cuentan en el promedio');
    const todo = computo({ diasSuspendidos: 91, diasDelPromedio: 91 });
    expect(leyendaDeLaSuspension(todo)).toContain('último salario ordinario');
  });

  it('con vacaciones muestra los días de derecho, gozados y los del saldo inicial', () => {
    const filas = filasDelComputo(
      computo({ prestacion: 'vacaciones', diasDeDerecho: '15.00', diasGozados: '5.00', diasDelSaldoInicial: '3.00' }),
    ).map((f) => f.etiqueta);
    expect(filas).toEqual(
      expect.arrayContaining(['Días de derecho', 'Días gozados', 'Días pendientes del saldo inicial']),
    );
  });

  it('en las vacaciones dice los días que se pagan y lo adelantado no queda bajo los pendientes', () => {
    const filas = filasDelComputo(
      computo({
        prestacion: 'vacaciones',
        diasGozados: '5.00',
        diasDelSaldoInicial: '3.00',
        diasACuentaDelSaldoInicial: '5.00',
        diasPagados: '7.04',
      }),
    ).map((f) => f.etiqueta);
    const desde = filas.indexOf('Días gozados');
    expect(filas.slice(desde, desde + 4)).toEqual([
      'Días gozados',
      'Gozados por adelantado, según el saldo inicial',
      'Días pendientes del saldo inicial',
      'Días que se pagan',
    ]);
  });
});
