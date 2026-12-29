/**
 * CA-4, caso C de §5.3: la apertura del 1 de enero de 2027 trae ventas y gastos de 2026 sin cerrar, y el cierre de 2027
 * los salda junto con los del año. El patrimonio se lee igual antes y después de cerrar.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { empresaConInicio } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_ESTADOS, crearCuentas, partida, type EscenarioDeEstados } from './soporte/escenario-de-estados-api.js';
import { cerrarEjercicio, crearCuentasDelPatrimonio, partidaDeLineas } from './soporte/escenario-despues-del-cierre.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2028-01-20T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let escenario: EscenarioDeEstados;

const pedir = async (ruta: string, consulta: string) => {
  const respuesta = await escenario.cuenta.propietario.get(`${RUTA_DE_ESTADOS}/${ruta}?${consulta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

interface Fila {
  clave: string;
}

const de = <T extends Fila>(filas: T[], clave: string) => filas.find((f) => f.clave === clave)!;

/** Resultados acumulados y resultado del ejercicio de los dos años que compara el balance al corte. */
async function balanceAl(corte: string) {
  const balance = await pedir('balance-general', `corte=${corte}`);
  expect(balance.cuadra).toBe(true);
  const { filas } = de(balance.secciones as (Fila & { filas: (Fila & Record<string, string>)[] })[], 'patrimonio');
  const par = (lado: 'actual' | 'anterior') =>
    ['resultados_acumulados', 'resultado_del_ejercicio'].map(
      (rubro) => filas.find((fila) => fila.clave === rubro)?.[lado] ?? '0.00',
    );
  return { actual: par('actual'), anterior: par('anterior') };
}

async function cambiosDe(ejercicio: number) {
  const estado = await pedir('cambios-en-el-patrimonio', `ejercicio=${ejercicio}`);
  const filas = estado.filas as (Fila & { inicial: string; final: string })[];
  return ['resultados_acumulados', 'resultado_del_ejercicio'].map((rubro) => {
    const { inicial, final } = de(filas, rubro);
    return [inicial, final];
  });
}

async function inventarioDe2027() {
  const libro = await pedir('libro-de-inventarios', 'ejercicio=2027');
  expect(libro.balanceDetallado.cuadra).toBe(true);
  const { lineas } = de(libro.balanceDetallado.grupos as (Fila & { lineas: Record<string, string>[] })[], 'patrimonio');
  return lineas.map((linea) => [linea['nombre'], linea['importe']]);
}

async function leerTodo() {
  return {
    balanceDe2027: await balanceAl('2027-12-31'),
    balanceDe2028: await balanceAl('2028-12-31'),
    cambiosDe2027: await cambiosDe(2027),
    cambiosDe2028: await cambiosDe(2028),
    inventario: await inventarioDe2027(),
  };
}

const LO_CORRECTO = {
  balanceDe2027: { actual: ['15000.00', '90000.00'], anterior: ['0.00', '0.00'] },
  balanceDe2028: { actual: ['105000.00', '0.00'], anterior: ['15000.00', '90000.00'] },
  cambiosDe2027: [
    ['15000.00', '15000.00'],
    ['0.00', '90000.00'],
  ],
  cambiosDe2028: [
    ['15000.00', '105000.00'],
    ['90000.00', '0.00'],
  ],
};

beforeAll(async () => {
  const usuario = 'cierreconanios';
  const cuenta = await empresaConInicio(entorno, {
    nombre: usuario,
    usuario,
    fechaDeInicio: '2027-01-01',
    modulos: ['terceros', 'contabilidad'],
  });
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2027-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
    firmaRepresentante: 'Ana Pérez',
    firmaContador: 'Luis Gómez',
    registroDelContador: '1234',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  escenario = { cuenta, cuentas: await crearCuentas(cuenta) };
  await crearCuentasDelPatrimonio(escenario);
  await partidaDeLineas(escenario, {
    tipo: 'apertura',
    fecha: '2027-01-01',
    glosa: 'Apertura con los resultados de 2026',
    lineas: [
      ['1.1', '115000.00', '0'],
      ['3.1', '0', '100000.00'],
      ['4.1', '0', '50000.00'],
      ['4.2', '35000.00', '0'],
    ],
  });
  const diario = { tipo: 'diario', fecha: '2027-06-01' };
  await partida(escenario, { ...diario, debe: '1.1', haber: '4.1', monto: '300000.00' });
  await partida(escenario, { ...diario, debe: '4.2', haber: '1.1', monto: '210000.00' });
});

describe('un cierre que salda también los resultados del año anterior', () => {
  it('no cambia el balance, el inventario ni los cambios en el patrimonio', async () => {
    const antes = await leerTodo();
    expect(antes).toMatchObject(LO_CORRECTO);

    await cerrarEjercicio(escenario, 2027, [
      ['4.1', '350000.00', '0'],
      ['4.2', '0', '245000.00'],
      ['3.2', '0', '90000.00'],
      ['3.3', '0', '15000.00'],
    ]);

    const despues = await leerTodo();
    expect(despues).toMatchObject(LO_CORRECTO);
    expect(antes.inventario).toEqual([
      ['Capital', '100000.00'],
      ['Resultados de ejercicios anteriores sin cerrar', '15000.00'],
      ['Resultado del ejercicio', '90000.00'],
    ]);
    // Cerrado, las cifras las dan las cuentas y no quedan líneas de resultados sin cerrar.
    expect(despues.inventario).toEqual([
      ['Capital', '100000.00'],
      ['Resultado del ejercicio', '90000.00'],
      ['Resultados acumulados', '15000.00'],
    ]);
  });
});

describe('el balance de comprobación con un corte anterior al cierre', () => {
  const momento = async (hasta: string) => {
    const balance = await pedir('balance-de-comprobacion', `hasta=${hasta}&antesDelCierre=true`);
    return [balance.ejercicioCerrado, balance.antesDelCierre];
  };

  it('no dice que el año está cerrado hasta que el corte alcanza la partida de cierre', async () => {
    expect(await momento('2027-06-30')).toEqual([false, false]);
    expect(await momento('2027-12-30')).toEqual([false, false]);
    expect(await momento('2027-12-31')).toEqual([true, true]);
  });
});
