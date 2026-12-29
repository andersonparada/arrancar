/** Cierre anual §6.1: qué parte de «Resultado del ejercicio» es del año y qué parte es de años anteriores. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { CuentaDeEstado } from '../../../dominio/estados/estado.js';
import { armarDependenciasDeEstados } from '../../../pruebas/dobles-de-estados.js';
import { ArmadorDeEstados } from './armador-de-estados.js';

const resultado: CuentaDeEstado = {
  id: 'resultado',
  codigo: '3.2',
  nombre: 'Resultado del ejercicio',
  naturaleza: 'acreedora',
  tipo: 'balance',
  rubro: 'resultado_del_ejercicio',
  corriente: false,
  claseDeFlujo: 'operacion',
  esDeDetalle: true,
};

let consultas: Awaited<ReturnType<typeof armarDependenciasDeEstados>>['consultas'];
let armador: ArmadorDeEstados;

beforeEach(async () => {
  ({ consultas } = await armarDependenciasDeEstados());
  armador = new ArmadorDeEstados(consultas);
});

/** Lo que dicen las filas de resultados del patrimonio. */
function filasDe(balance: Awaited<ReturnType<ArmadorDeEstados['balanceAl']>>) {
  const { filas } = balance.secciones.find((s) => s.clave === 'patrimonio')!;
  const de = (clave: string) => filas.find((f) => f.clave === clave)!.importeCentavos;
  return { acumulados: de('resultados_acumulados'), ejercicio: de('resultado_del_ejercicio') };
}

const ventas: CuentaDeEstado = {
  ...resultado,
  id: 'ventas',
  codigo: '4.1',
  tipo: 'resultados',
  rubro: 'ingresos_ordinarios',
};

const saldo = (centavosAcreedores: number) => new Map([['resultado', -centavosAcreedores]]);

describe('la cuenta «Resultado del ejercicio» en el balance', () => {
  it('sin ningún cierre se lee como está', async () => {
    consultas.saldosPorCorte.set('2027-12-31', saldo(500));

    const balance = await armador.balanceAl('2027-12-31', [resultado]);

    expect(filasDe(balance)).toEqual({ acumulados: 0, ejercicio: 500 });
  });

  it('con un cierre, lo que no le llevaron este año son resultados acumulados', async () => {
    consultas.cierreDesde = '2026-12-31';
    consultas.saldosPorCorte.set('2027-12-31', saldo(500));
    consultas.llevadoPorRango.set('2027-01-01|2027-12-31|cierre', saldo(200));
    consultas.movimientosPorRango.set('2027-01-01|2027-12-31', new Map([['ventas', -200]]));

    const balance = await armador.balanceAl('2027-12-31', [ventas, resultado]);

    expect(filasDe(balance)).toEqual({ acumulados: 300, ejercicio: 200 });
  });

  it('un cierre que salda también años anteriores no les cambia el nombre al resultado del año', async () => {
    consultas.cierreDesde = '2027-12-31';
    consultas.saldosPorCorte.set('2027-12-31', saldo(900));
    consultas.llevadoPorRango.set('2027-01-01|2027-12-31|cierre', saldo(900));
    consultas.movimientosPorRango.set('2027-01-01|2027-12-31', new Map([['ventas', -900]]));

    const balance = await armador.balanceAl('2027-12-31', [ventas, resultado]);

    expect(filasDe(balance)).toEqual({ acumulados: 0, ejercicio: 900 });
  });

  it('al inicio de un año, lo que carga una apertura posterior al 1 de enero es del ejercicio (H6)', async () => {
    const rango = { desde: '2027-01-01', hasta: '2027-12-31' };
    consultas.cierreDesde = '2027-12-31';
    consultas.saldosAlInicioPorRango.set('2027-01-01|2027-12-31', saldo(700));
    consultas.llevadoPorRango.set('2027-01-01|2027-12-31|apertura', saldo(700));

    const balance = await armador.balanceAlInicio(rango, [resultado]);

    expect(filasDe(balance)).toEqual({ acumulados: 0, ejercicio: 700 });
  });
});
