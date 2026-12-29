import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { RangoDeFechasInvalido, ReporteDemasiadoGrande } from '../../../dominio/reportes/errores-de-reportes.js';
import { armarDependenciasDeReportes, cuentaDeReporte, lineaDeLibro } from '../../../pruebas/dobles-de-reportes.js';
import { VerAuxiliarPorTercero } from './ver-auxiliar-por-tercero.js';
import { VerBalanceDeComprobacion } from './ver-balance-de-comprobacion.js';
import { VerCuadraturas } from './ver-cuadraturas.js';
import { VerDiario } from './ver-diario.js';
import { VerMayor } from './ver-mayor.js';
import { TOPE_DE_LINEAS_DEL_REPORTE } from './dependencias-de-reportes.js';

const operador = operadorDePrueba();
const ENERO = { desde: '2026-01-01', hasta: '2026-01-31' };

describe('VerDiario', () => {
  it('rechaza un rango al revés', async () => {
    const { dependencias } = armarDependenciasDeReportes();

    await expect(
      new VerDiario(dependencias).ejecutar(operador, {
        desde: '2026-02-01',
        hasta: '2026-01-01',
        pagina: 1,
        tamano: 50,
      }),
    ).rejects.toBeInstanceOf(RangoDeFechasInvalido);
  });
});

describe('VerMayor', () => {
  function escenario() {
    const base = armarDependenciasDeReportes();
    base.saldos.cuentasDeLaEmpresa = [cuentaDeReporte('caja', '1.1'), cuentaDeReporte('banco', '1.2')];
    base.saldos.movimientosFijos = [
      { cuentaId: 'caja', inicialCentavos: 10000, debeCentavos: 5000, haberCentavos: 2000 },
      { cuentaId: 'banco', inicialCentavos: 0, debeCentavos: 0, haberCentavos: 0 },
    ];
    base.saldos.lineasFijas = [
      lineaDeLibro({ debeCentavos: 5000 }),
      lineaDeLibro({ haberCentavos: 2000, fecha: '2026-01-20', partidaId: 'partida-2', numero: 2 }),
    ];
    return { ...base, mayor: new VerMayor(base.dependencias) };
  }

  const filtro = { ...ENERO, pagina: 1, tamano: 20 };

  it('trae el saldo anterior, los movimientos con su saldo corrido y el saldo final; omite cuentas sin nada', async () => {
    const { mayor } = escenario();

    const resultado = await mayor.ejecutar(operador, filtro);

    expect(resultado.total).toBe(1);
    expect(resultado.cuentas[0]).toMatchObject({
      codigo: '1.1',
      saldoAnterior: '100.00',
      debe: '50.00',
      haber: '20.00',
      saldoFinal: '130.00',
    });
    expect(resultado.cuentas[0]!.movimientos.map(({ saldo }) => saldo)).toEqual(['150.00', '130.00']);
  });

  it('pagina por cuenta', async () => {
    const { mayor, saldos } = escenario();
    saldos.movimientosFijos[1] = { cuentaId: 'banco', inicialCentavos: 500, debeCentavos: 0, haberCentavos: 0 };

    const segunda = await mayor.ejecutar(operador, { ...filtro, tamano: 1, pagina: 2 });

    expect(segunda.total).toBe(2);
    expect(segunda.cuentas.map(({ codigo }) => codigo)).toEqual(['1.2']);
  });

  it('una cuenta que no existe da error', async () => {
    const { mayor } = escenario();

    await expect(mayor.ejecutar(operador, { ...filtro, cuentaId: 'no-existe' })).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });

  it('si el rango trae más líneas que el tope, pide acotarlo', async () => {
    const { mayor, saldos } = escenario();
    saldos.lineasFijas = Array.from({ length: TOPE_DE_LINEAS_DEL_REPORTE + 1 }, () =>
      lineaDeLibro({ debeCentavos: 1 }),
    );

    await expect(mayor.ejecutar(operador, filtro)).rejects.toBeInstanceOf(ReporteDemasiadoGrande);
  });
});

describe('VerBalanceDeComprobacion', () => {
  it('sin fecha inicial toma el primero de enero del ejercicio del corte', async () => {
    const { dependencias, saldos } = armarDependenciasDeReportes();
    saldos.cuentasDeLaEmpresa = [cuentaDeReporte('caja', '1.1')];
    saldos.movimientosFijos = [{ cuentaId: 'caja', inicialCentavos: 0, debeCentavos: 100, haberCentavos: 100 }];

    const balance = await new VerBalanceDeComprobacion(dependencias).ejecutar(operador, { hasta: '2026-06-30' });

    expect(saldos.ultimoRango).toEqual({ desde: '2026-01-01', hasta: '2026-06-30' });
    expect(balance).toMatchObject({ cuadra: true, desde: '2026-01-01' });
    expect(balance.filas[0]).toMatchObject({
      debe: '1.00',
      haber: '1.00',
      saldoFinal: { deudor: '0.00', acreedor: '0.00' },
    });
  });

  it('deja fuera el cierre solo si se pide y el año del corte está cerrado', async () => {
    const { dependencias, saldos } = armarDependenciasDeReportes();
    const ver = new VerBalanceDeComprobacion(dependencias);
    const antes = (hasta: string) => ver.ejecutar(operador, { hasta, antesDelCierre: true });
    saldos.ejerciciosCerrados = [2026];

    expect(await ver.ejecutar(operador, { hasta: '2026-12-31' })).toMatchObject({
      ejercicioCerrado: true,
      antesDelCierre: false,
    });
    expect(saldos.sinCierreDe).toBeUndefined();
    expect(await antes('2026-12-31')).toMatchObject({ antesDelCierre: true });
    expect(saldos.sinCierreDe).toBe(2026);
    expect(await antes('2026-06-30')).toMatchObject({ ejercicioCerrado: false, antesDelCierre: false });
    expect(saldos.sinCierreDe).toBeUndefined();
    expect(await antes('2027-12-31')).toMatchObject({ ejercicioCerrado: false, antesDelCierre: false });
    expect(saldos.sinCierreDe).toBeUndefined();
  });

  it('un saldo acreedor sale en su columna', async () => {
    const { dependencias, saldos } = armarDependenciasDeReportes();
    saldos.cuentasDeLaEmpresa = [cuentaDeReporte('ventas', '4.1')];
    saldos.movimientosFijos = [{ cuentaId: 'ventas', inicialCentavos: 0, debeCentavos: 0, haberCentavos: 25050 }];

    const balance = await new VerBalanceDeComprobacion(dependencias).ejecutar(operador, { hasta: '2026-01-31' });

    expect(balance.filas[0]!.saldoFinal).toEqual({ deudor: '0.00', acreedor: '250.50' });
    expect(balance.cuadra).toBe(false);
  });
});

describe('VerAuxiliarPorTercero', () => {
  function escenario() {
    const base = armarDependenciasDeReportes();
    base.saldos.cuentasDeLaEmpresa = [cuentaDeReporte('proveedores', '2.1')];
    base.auxiliar.saldosFijos = [
      { terceroId: 'prov-a', nombre: 'Proveedor A', inicialCentavos: -10000, debeCentavos: 0, haberCentavos: 5000 },
      { terceroId: 'prov-b', nombre: 'Proveedor B', inicialCentavos: 0, debeCentavos: 0, haberCentavos: 0 },
    ];
    base.auxiliar.lineasFijas = [lineaDeLibro({ cuentaId: 'proveedores', terceroId: 'prov-a', haberCentavos: 5000 })];
    return { ...base, ver: new VerAuxiliarPorTercero(base.dependencias) };
  }

  it('avisa de lo sin tercero de antes del rango aunque su Debe y su Haber se anulen', async () => {
    const base = escenario();
    const ceros = { inicialCentavos: 0, debeCentavos: 0, haberCentavos: 0 };
    base.auxiliar.sumasSinTercero = { ...ceros, movidoAntesCentavos: 20000, porAsignar: true };

    const resultado = await base.ver.ejecutar(operador, { ...ENERO, cuentaId: 'proveedores' });

    expect(resultado.sinTercero).toMatchObject({ saldoAnterior: '0.00', saldoFinal: '0.00', movimientos: [] });
  });

  it('por tercero, con saldo anterior, movimientos y saldo final; omite al que no se movió', async () => {
    const { ver } = escenario();

    const resultado = await ver.ejecutar(operador, { ...ENERO, cuentaId: 'proveedores' });

    expect(resultado.terceros).toHaveLength(1);
    expect(resultado.terceros[0]).toMatchObject({
      nombre: 'Proveedor A',
      saldoAnterior: '-100.00',
      saldoFinal: '-150.00',
    });
    expect(resultado.saldoFinal).toBe('-150.00');
  });

  const sinTerceroDe = (base: ReturnType<typeof escenario>, debe: number, haber: number) => {
    const sumas = { inicialCentavos: 0, debeCentavos: debe, haberCentavos: haber };
    base.auxiliar.sumasSinTercero = { ...sumas, movidoAntesCentavos: 0, porAsignar: true };
    base.saldos.movimientosFijos = [
      { cuentaId: 'proveedores', inicialCentavos: -10000, debeCentavos: debe, haberCentavos: 5000 + haber },
    ];
  };

  it('lo que no tiene tercero va aparte y, con los terceros, suma el saldo del mayor', async () => {
    const base = escenario();
    base.auxiliar.pide = true;
    sinTerceroDe(base, 0, 134400);
    base.auxiliar.lineasSinTerceroFijas = [lineaDeLibro({ cuentaId: 'proveedores', haberCentavos: 134400 })];

    const resultado = await base.ver.ejecutar(operador, { ...ENERO, cuentaId: 'proveedores' });

    expect(resultado.sinTercero).toMatchObject({ haber: '1344.00', saldoFinal: '-1344.00' });
    expect(resultado.sinTercero!.movimientos).toHaveLength(1);
    expect(resultado).toMatchObject({ pideTercero: true, saldoFinal: '-150.00', saldoDelMayor: '-1494.00' });
  });

  it('con filtro de tercero sigue saliendo lo que no tiene tercero', async () => {
    const base = escenario();
    sinTerceroDe(base, 0, 100);

    const resultado = await base.ver.ejecutar(operador, {
      ...ENERO,
      cuentaId: 'proveedores',
      terceroId: 'prov-b',
    });

    expect(resultado.terceros).toEqual([]);
    expect(resultado.sinTercero).not.toBeNull();
  });

  it('un Debe y un Haber opuestos con saldo cero también salen; sin nada, `null`', async () => {
    const base = escenario();
    const pedir = () => base.ver.ejecutar(operador, { ...ENERO, cuentaId: 'proveedores' });

    expect((await pedir()).sinTercero).toBeNull();
    sinTerceroDe(base, 700, 700);

    expect((await pedir()).sinTercero).toMatchObject({ debe: '7.00', haber: '7.00', saldoFinal: '0.00' });
  });

  it('el detalle sin tercero que pasa del tope se omite, sin error y con sus totales', async () => {
    const base = escenario();
    sinTerceroDe(base, 500, 0);
    base.auxiliar.lineasSinTerceroFijas = Array.from({ length: TOPE_DE_LINEAS_DEL_REPORTE + 1 }, () =>
      lineaDeLibro({ debeCentavos: 1 }),
    );

    const resultado = await base.ver.ejecutar(operador, { ...ENERO, cuentaId: 'proveedores' });

    expect(resultado.sinTercero).toMatchObject({ debe: '5.00', movimientos: [], movimientosOmitidos: true });
  });

  it('una cuenta que no existe da error', async () => {
    const { ver } = escenario();

    await expect(ver.ejecutar(operador, { ...ENERO, cuentaId: 'otra' })).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });
});

describe('VerCuadraturas', () => {
  function escenario() {
    const base = armarDependenciasDeReportes();
    base.saldos.cuentasDeLaEmpresa = [cuentaDeReporte('proveedores', '2.1', { nombre: 'Proveedores' })];
    base.enlaces.cuentas = { proveedores: 'proveedores' };
    base.modulos.respuestas = [
      {
        modulo: 'cuentas-por-pagar',
        saldos: {
          nombreDelModulo: 'Cuentas por pagar',
          lineas: [
            { rol: 'proveedores', llave: null, terceroId: null, montoCentavos: -11200, etiqueta: 'Proveedores' },
            { rol: 'iva_credito_fiscal', llave: null, terceroId: null, montoCentavos: 1200, etiqueta: 'IVA' },
          ],
          pendientes: ['Hay 2 documentos sin asignar'],
        },
      },
    ];
    return { ...base, cuadraturas: new VerCuadraturas(base.dependencias) };
  }

  it('compara los auxiliares con el mayor y avisa de lo que no tiene cuenta ni cuadra', async () => {
    const { cuadraturas, saldos, modulos } = escenario();
    saldos.mayorAFecha = new Map([['proveedores', -10000]]);

    const resultado = await cuadraturas.ejecutar(operador, { corte: '2026-01-31' });

    expect(modulos.ultimaPregunta).toEqual({ fecha: '2026-01-31', proposito: 'cuadratura' });
    expect(resultado.cuadra).toBe(false);
    expect(resultado.diferencias).toEqual([
      {
        cuentaId: 'proveedores',
        cuenta: '2.1 Proveedores',
        modulos: ['Cuentas por pagar'],
        roles: ['proveedores'],
        auxiliares: '-112.00',
        mayor: '-100.00',
        diferencia: '12.00',
        conciliatorias: '0.00',
        sinExplicar: '12.00',
        documentos: [],
      },
    ]);
    expect(resultado.sinEnlace).toEqual([
      { modulo: 'Cuentas por pagar', rol: 'iva_credito_fiscal', llave: null, monto: '12.00' },
    ]);
    expect(resultado.pendientes).toEqual([{ modulo: 'Cuentas por pagar', mensaje: 'Hay 2 documentos sin asignar' }]);
  });

  it('con el mayor igual a los auxiliares cuadra, y enseña lo que comparó con diferencia cero', async () => {
    const { cuadraturas, saldos } = escenario();
    saldos.mayorAFecha = new Map([['proveedores', -11200]]);

    const resultado = await cuadraturas.ejecutar(operador, { corte: '2026-01-31' });

    expect(resultado.cuadra).toBe(true);
    expect(resultado.comparadas).toMatchObject([
      { cuenta: '2.1 Proveedores', auxiliares: '-112.00', mayor: '-112.00', diferencia: '0.00' },
    ]);
  });
});
