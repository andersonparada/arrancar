import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { aporte, pago, renglonDe, rubroDeDinero, saldoDe } from '../../../pruebas/dinero.js';
import { escenarioDeDinero } from '../../../pruebas/dobles-de-dinero.js';
import { AjustarImpuesto, VolverAlCalculado } from './ajustar-impuesto.js';
import { ConsultarDinero } from './consultar-dinero.js';
import { DeshacerMarca } from './deshacer-marca.js';
import { MarcarPrevisto, type SolicitudDeMarca } from './marcar-previsto.js';
import { QuitarAtrasados } from './quitar-atrasados.js';

const operador = operadorDePrueba();
const permisos = new Set<string>();
const ABONO = 'abono:2027-04';
const LUZ = 'luz:2027-05';
let e: ReturnType<typeof escenarioDeDinero>;

beforeEach(() => {
  e = escenarioDeDinero();
  e.empresa.rubros = [rubroDeDinero('abono', { mide: 'compra' }), rubroDeDinero('luz')];
  e.empresa.renglones = [renglonDe('abono', '2027-04', 3000), renglonDe('luz', '2027-05', 500)];
  e.empresa.aportes = [saldoDe(10000)];
});

const consultar = (meses = 3) =>
  new ConsultarDinero({ unidadDeTrabajo: e.marcas.unidadDeTrabajo, lector: e.lector }).ejecutar(operador, {
    meses,
    permisos,
  });
const marcar = (solicitud: SolicitudDeMarca) =>
  new MarcarPrevisto(e.marcas).ejecutar(operador, { solicitud, permisos });
const sale = async () => (await consultar()).meses.map((mes) => mes.sale);

describe('consultar el dinero', () => {
  it('pide los hechos desde lo más viejo previsto y arma los meses pedidos', async () => {
    const dinero = await consultar(2);

    expect(dinero.meses.map((mes) => mes.mes)).toEqual(['2027-05-01', '2027-06-01']);
    expect(dinero.meses[0]).toMatchObject({ empieza: '10000.00', sale: '3500.00', termina: '6500.00' });
    expect(e.consultas[0]).toMatchObject({ hoy: '2027-05-10', desde: '2027-04-01' });
  });

  it('sin el Libro de compras no calcula impuestos y lo dice', async () => {
    e.empresa.modulos = [];

    expect((await consultar()).avisos).toContain('impuestos_a_mano');
  });
});

describe('marcar lo previsto', () => {
  it('«Ya se hizo» sin monto saca todo lo que falta, con auditoría; deshacer lo devuelve', async () => {
    await marcar({ renglonId: LUZ, mes: '2027-05-01', accion: 'ya_se_hizo' });
    expect(await sale()).toEqual(['3000.00', '0.00', '0.00']);

    await new DeshacerMarca(e.marcas).ejecutar(operador, 'marca-1');

    expect(await sale()).toEqual(['3500.00', '0.00', '0.00']);
    expect(e.auditoria.acciones()).toEqual(['presupuestos.dinero:anular', 'presupuestos.dinero:eliminar']);
    expect(e.auditoria.entradas[0]).toMatchObject({
      anterior: { renglonId: LUZ, mesOrigen: '2027-05-01', monto: '500.00' },
    });
  });

  it('mover cambia el mes y no deja rastro de anulación', async () => {
    await marcar({ renglonId: ABONO, mes: '2027-04-01', accion: 'mover', monto: '1000', mesNuevo: '2027-07-01' });

    expect(await sale()).toEqual(['2500.00', '0.00', '1000.00']);
    expect(e.auditoria.entradas).toEqual([]);
  });

  it('no deja quitar más de lo que falta, ni mover al pasado, ni marcar lo que ya no falta', async () => {
    await expect(marcar({ renglonId: LUZ, mes: '2027-05-01', accion: 'quitar', monto: '500.01' })).rejects.toThrow(
      'hasta Q 500.00',
    );
    await expect(
      marcar({ renglonId: LUZ, mes: '2027-05-01', accion: 'mover', mesNuevo: '2027-04-01' }),
    ).rejects.toThrow('posterior');
    await marcar({ renglonId: LUZ, mes: '2027-05-01', accion: 'quitar' });
    await expect(marcar({ renglonId: LUZ, mes: '2027-05-01', accion: 'quitar' })).rejects.toThrow('ya no falta');
  });

  it('se marca lo de un mes: lo movido y lo que quedó se responden por separado', async () => {
    const abono = { renglonId: ABONO, accion: 'mover' as const };
    await marcar({ ...abono, mes: '2027-04-01', monto: '1000', mesNuevo: '2027-07-01' });

    const demas = { ...abono, mes: '2027-04-01', monto: '2000.01', mesNuevo: '2027-05-01' };
    await expect(marcar(demas)).rejects.toThrow('hasta Q 2,000.00');
    await marcar({ ...demas, monto: '2000' });

    expect(await sale()).toEqual(['2500.00', '0.00', '1000.00']);
    expect((await consultar()).porResponder).toEqual([]);
    expect(e.repositorio.marcas.map(({ mesOrigen }) => mesOrigen)).toEqual(['2027-04-01', '2027-04-01']);
  });

  it('la misma clave no anota dos veces', async () => {
    const solicitud: SolicitudDeMarca = {
      ...{ renglonId: ABONO, mes: '2027-04-01', accion: 'quitar', monto: '100' },
      claveDeIdempotencia: 'una',
    };
    await marcar(solicitud);
    await marcar(solicitud);

    expect(e.repositorio.marcas).toHaveLength(1);
  });

  it('deshacer una marca que no existe responde que no existe', async () => {
    await expect(new DeshacerMarca(e.marcas).ejecutar(operador, 'marca-9')).rejects.toThrow('no existe');
  });

  it('«Quitar todos» quita solo lo atrasado y respeta lo ya movido', async () => {
    await marcar({ renglonId: ABONO, mes: '2027-04-01', accion: 'mover', monto: '1000', mesNuevo: '2027-07-01' });
    const quitar = new QuitarAtrasados({ ...e.marcas, marcar: new MarcarPrevisto(e.marcas) });

    expect(await quitar.ejecutar(operador, { lista: 'porResponder', permisos })).toEqual({ quitados: 1 });

    expect(await sale()).toEqual(['500.00', '0.00', '1000.00']);
    expect((await consultar()).porResponder).toEqual([]);
  });
});

describe('cambiar el impuesto calculado', () => {
  const llave = { mes: '2027-06-01', clase: 'iva' as const };

  it('se cambia, se audita con lo de antes y se vuelve al calculado', async () => {
    e.empresa.aportes = [aporte({ pagos: [pago('entra', '2027-05-20', 1)] })];
    const ajustar = new AjustarImpuesto(e.marcas);
    await ajustar.ejecutar(operador, { ...llave, monto: '250' });
    await ajustar.ejecutar(operador, { ...llave, monto: '300', motivo: 'El contador' });
    expect((await consultar()).meses[1]).toMatchObject({ sale: '300.00' });

    await new VolverAlCalculado(e.marcas).ejecutar(operador, llave);
    await new VolverAlCalculado(e.marcas).ejecutar(operador, llave);

    expect((await consultar()).meses[1]).toMatchObject({ sale: '0.00' });
    expect(e.auditoria.acciones()).toEqual([
      'presupuestos.dinero:corregir',
      'presupuestos.dinero:corregir',
      'presupuestos.dinero:eliminar',
    ]);
    expect(e.auditoria.entradas[1]).toMatchObject({ anterior: { monto: '250.00' }, motivo: 'El contador' });
  });

  it('el mes debe ser un primer día', () => {
    expect(() => new AjustarImpuesto(e.marcas).ejecutar(operador, { ...llave, mes: '2027-06-02', monto: '1' })).toThrow(
      'primer día',
    );
  });
});
