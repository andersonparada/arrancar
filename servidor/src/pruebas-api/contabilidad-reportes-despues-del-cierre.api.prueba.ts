/**
 * CA-4: los reportes presentan igual el patrimonio antes y después del cierre, y sin traslado todavía el resultado sale
 * en acumulados. Sin ningún cierre se leen las cuentas tal como están.
 */
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { lineasSinTerceroDelMes } from '../modulos/contabilidad/infraestructura/persistencia/lineas-sin-tercero.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_ESTADOS, partida, type EscenarioDeEstados } from './soporte/escenario-de-estados-api.js';
import {
  cerrar2026,
  partidaDeLineas,
  prepararEmpresaPorCerrar,
  trasladar2026,
} from './soporte/escenario-despues-del-cierre.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-20T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let escenario: EscenarioDeEstados;

const pedir = async (ruta: string, consulta: string) => {
  const respuesta = await escenario.cuenta.propietario.get(`${RUTA_DE_ESTADOS}/${ruta}?${consulta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

interface Seccion {
  clave: string;
  actual: string;
  filas: { clave: string; actual: string }[];
}

/** Capital (menos retiros), reservas, acumulados, resultado del ejercicio y el total del patrimonio al corte. */
async function patrimonioAl(corte: string): Promise<string[]> {
  const balance = await pedir('balance-general', `corte=${corte}`);
  expect(balance.cuadra).toBe(true);
  const { filas } = (balance.secciones as Seccion[]).find((s) => s.clave === 'patrimonio')!;
  const rubros = ['capital', 'reservas', 'resultados_acumulados', 'resultado_del_ejercicio'];
  return [...rubros.map((r) => filas.find((f) => f.clave === r)?.actual ?? '0.00'), balance.totalPatrimonio.actual];
}

async function flujoDe(desde: string, hasta: string) {
  const flujo = await pedir('flujo-de-efectivo', `desde=${desde}&hasta=${hasta}`);
  expect(flujo.cuadra).toBe(true);
  return [flujo.operacion.actual, flujo.inversion.actual, flujo.financiamiento.actual];
}

const auxiliarDeVentas = (desde: string, hasta: string) =>
  pedir('auxiliar-por-tercero', `cuentaId=${escenario.cuentas['4.1']}&desde=${desde}&hasta=${hasta}`);

beforeAll(async () => {
  escenario = await prepararEmpresaPorCerrar(entorno, 'despuesdelcierre');
});

describe('una empresa que nunca ha cerrado', () => {
  it('lee la cuenta «Resultado del ejercicio» y las partidas de solo patrimonio tal como están', async () => {
    const id = await partidaDeLineas(escenario, {
      fecha: '2026-10-01',
      glosa: 'Movimiento a mano del patrimonio',
      lineas: [
        ['3.1', '1000.00', '0'],
        ['3.2', '0', '1000.00'],
      ],
    });

    expect(await patrimonioAl('2026-12-31')).toEqual(['91000.00', '0.00', '0.00', '22000.00', '113000.00']);
    expect(await flujoDe('2026-10-01', '2026-10-31')).toEqual(['1000.00', '0.00', '-1000.00']);
    const anulada = await escenario.cuenta.propietario.post(`/api/contabilidad/partidas/${id}/anular`, {
      motivo: 'Solo era de la prueba',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  });
});

const ANTES_DE_CERRAR = ['92000.00', '0.00', '0.00', '21000.00', '113000.00'];

describe('el año cerrado', () => {
  it('da el mismo balance que antes de cerrarlo', async () => {
    expect(await patrimonioAl('2026-12-31')).toEqual(ANTES_DE_CERRAR);

    await cerrar2026(escenario);

    expect(await patrimonioAl('2026-12-31')).toEqual(ANTES_DE_CERRAR);
  });

  it('sin traslado todavía, al año siguiente el resultado sale en acumulados, también en el inventario', async () => {
    await partida(escenario, { tipo: 'diario', fecha: '2027-02-10', debe: '1.1', haber: '4.1', monto: '10000.00' });

    expect(await patrimonioAl('2027-01-01')).toEqual(['92000.00', '0.00', '21000.00', '0.00', '113000.00']);
    expect(await patrimonioAl('2027-02-10')).toEqual(['92000.00', '0.00', '21000.00', '10000.00', '123000.00']);
    const libro = await pedir('libro-de-inventarios', 'ejercicio=2027');
    const lineas = libro.balanceDetallado.grupos.find((g: { clave: string }) => g.clave === 'patrimonio').lineas;
    expect(lineas.map((l: { nombre: string; importe: string }) => [l.nombre, l.importe])).toEqual([
      ['Capital', '100000.00'],
      ['Retiros del propietario', '-8000.00'],
      ['Resultados de ejercicios anteriores sin trasladar', '21000.00'],
      ['Resultado del ejercicio', '10000.00'],
    ]);
    expect(libro.balanceDetallado.cuadra).toBe(true);
  });

  it('con el traslado hecho el capital sube y el flujo no lo toma como movimiento de efectivo', async () => {
    await trasladar2026(escenario);

    expect(await patrimonioAl('2027-03-20')).toEqual(['113000.00', '0.00', '0.00', '10000.00', '123000.00']);
    expect(await flujoDe('2027-01-01', '2027-03-20')).toEqual(['10000.00', '0.00', '0.00']);
  });

  it('los cambios en el patrimonio de 2027 empiezan con el balance del cierre', async () => {
    const estado = await pedir('cambios-en-el-patrimonio', 'ejercicio=2027');

    const filas = estado.filas as { clave: string; inicial: string; final: string }[];
    const de = (clave: string) => filas.filter((f) => f.clave === clave).map((f) => [f.inicial, f.final])[0];
    expect(de('capital')).toEqual(['92000.00', '113000.00']);
    expect(de('resultado_del_ejercicio')).toEqual(['21000.00', '10000.00']);
    expect(de('resultados_acumulados')).toEqual(['0.00', '0.00']);
    expect([estado.total.inicial, estado.total.final]).toEqual(['113000.00', '123000.00']);
  });

  it('el auxiliar de una cuenta de resultados no lleva el cierre ni arrastra el año cerrado', async () => {
    const delCerrado = await auxiliarDeVentas('2026-01-01', '2026-12-31');
    const delSiguiente = await auxiliarDeVentas('2027-01-01', '2027-03-20');

    expect(delCerrado.sinTercero).toMatchObject({ saldoAnterior: '0.00', saldoFinal: '-50000.00' });
    expect(delCerrado.saldoDelMayor).toBe('-50000.00');
    expect(delSiguiente.sinTercero).toMatchObject({ saldoAnterior: '0.00', haber: '10000.00' });
    expect(delSiguiente.sinTercero.movimientos).toHaveLength(1);
    expect(delSiguiente.saldoDelMayor).toBe('-10000.00');
  });
});

describe('el balance de comprobación del año cerrado', () => {
  const saldos = async (consulta: string) => {
    const balance = await pedir('balance-de-comprobacion', consulta);
    expect(balance.cuadra).toBe(true);
    const { deudor, acreedor } = balance.totales.saldoFinal;
    return [balance.ejercicioCerrado, balance.antesDelCierre, deudor, acreedor];
  };

  it('se ve antes y después del cierre, y por omisión después', async () => {
    expect(await saldos('hasta=2026-12-31')).toEqual([true, false, '150000.00', '150000.00']);
    expect(await saldos('hasta=2026-12-31&antesDelCierre=true')).toEqual([true, true, '179000.00', '179000.00']);
  });

  it('un año sin cerrar no ofrece la opción y «antes» conserva el cierre del año pasado', async () => {
    const despues = await saldos('hasta=2027-03-20');

    expect(despues).toEqual([false, false, '152000.00', '152000.00']);
    expect(await saldos('hasta=2027-03-20&antesDelCierre=true')).toEqual(despues);
  });

  it('el Excel dice de qué lado del cierre es', async () => {
    const filtrosDe = async (consulta: string) => {
      const ruta = `${RUTA_DE_ESTADOS}/balance-de-comprobacion/exportar?${consulta}`;
      const respuesta = await escenario.cuenta.propietario.get(ruta);
      expect(respuesta.estado).toBe(200);
      const libro = new ExcelJS.Workbook();
      await libro.xlsx.load(respuesta.cuerpo as unknown as ExcelJS.Buffer);
      const textos: string[] = [];
      libro.worksheets[0]!.eachRow((filaDeHoja) => filaDeHoja.eachCell((celda) => textos.push(String(celda.value))));
      return textos.filter((texto) => texto.includes('del cierre del ejercicio'));
    };

    expect(await filtrosDe('hasta=2026-12-31')).toEqual(['Después del cierre del ejercicio 2026']);
    expect(await filtrosDe('hasta=2026-12-31&antesDelCierre=true')).toEqual(['Antes del cierre del ejercicio 2026']);
    expect(await filtrosDe('hasta=2027-03-20')).toEqual([]);
  });
});

describe('las líneas sin tercero del período de cierre', () => {
  it('no cuentan las de la partida de cierre', async () => {
    const { cuentaId, empresaId } = escenario.cuenta;
    await consultar(`update contabilidad.cuentas set pide_tercero = true where id = '${escenario.cuentas['4.1']}'`);
    const [usuario] = await consultar<{ id: string }>(
      "select id from core.usuarios where usuario = 'despuesdelcierre'",
    );
    const operador = { usuarioId: usuario!.id, cuentaId, empresaId, esSuperacceso: false };

    const sinTercero = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
      lineasSinTerceroDelMes({ ejercicio: 2026, mes: 13 }),
    );

    expect(sinTercero).toEqual([]);
  });

  it('tampoco las del traslado', async () => {
    const { cuentaId, empresaId } = escenario.cuenta;
    const id = await partidaDeLineas(escenario, {
      fecha: '2027-03-01',
      glosa: 'Traslado del resultado del ejercicio 2026',
      lineas: [
        ['3.2', '100.00', '0'],
        ['3.3', '0', '100.00'],
      ],
    });
    await consultar(`update contabilidad.cuentas set pide_tercero = true where id = '${escenario.cuentas['3.3']}'`);
    const [usuario] = await consultar<{ id: string }>(
      "select id from core.usuarios where usuario = 'despuesdelcierre'",
    );
    const operador = { usuarioId: usuario!.id, cuentaId, empresaId, esSuperacceso: false };
    const deMarzo = () =>
      dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
        lineasSinTerceroDelMes({ ejercicio: 2027, mes: 3 }),
      );
    expect(await deMarzo()).toHaveLength(1);

    await consultar(
      `set session_replication_role = replica;
       update contabilidad.partidas set tipo = 'traslado' where id = '${id}'`,
    );

    expect(await deMarzo()).toEqual([]);
  });
});
