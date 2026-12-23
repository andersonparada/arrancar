/**
 * CU-CT-c (`diseno-cultivos.md`, §5.3, §5.4 y §17 caso 6): reabrir ciclos de una cadena X → Y → Z que siguen cerrados sus
 * orígenes. La parte de cada uno vuelve de variación una sola vez, en cualquier orden.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { fijarPoliticaDeCostoTardio } from './soporte/escenario-de-costo-tardio.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarDevoluciones, hoy, type CicloAplicado } from './soporte/escenario-de-devolucion.js';
import { variacionDelAuxiliar } from './soporte/variacion-del-auxiliar.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarDevoluciones>>;

beforeAll(async () => {
  e = await armarDevoluciones(entorno, 'cadenacerrada');
});

type Cadena = CicloAplicado & { y: string; z: string };
type Nombre = 'x' | 'y' | 'z';

const dividirA = (cicloId: string, c: CicloAplicado, datos: { cantidad: string; fecha: string }) =>
  e.dividir(cicloId, { ...datos, parcelaId: c.parcelaId });

/** X (4,000 m², Q20.00), Y de 1,000 m² (Q5.00) y Z, la mitad de Y (Q2.50). */
async function cadena(): Promise<Cadena> {
  const x = await e.cicloAplicado();
  const y = await dividirA(x.cicloId, x, { cantidad: '1000', fecha: '2026-07-01' });
  return { ...x, y, z: await dividirA(y, x, { cantidad: '500', fecha: '2026-08-01' }) };
}

const idDe = (c: Cadena, nombre: Nombre) => ({ x: c.cicloId, y: c.y, z: c.z })[nombre];

const centavosDe = (...ids: string[]) => Promise.all(ids.map((id) => e.centavos(id)));

/** La aplicación de X pasa de Q20.00 a Q30.00 con sus ciclos cerrados. */
async function cerrarYRecalcular(c: CicloAplicado, ciclos: string[]) {
  const cosechas: string[] = [];
  for (const id of ciclos) cosechas.push(await e.cerrar(id));
  await e.comprar(c.articuloId, { fecha: '2026-04-01', costoTotal: '400.00' });
  return cosechas;
}

async function anularCosecha(cosechaId: string) {
  const anulada = await e.propietario.post(`/api/cultivos/cosechas/${cosechaId}/anular`, { motivo: 'Para dividir' });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
}

const saldos = () => Promise.all([e.cuentas.enProceso, e.cuentas.variacion].map(saldoDeLaCuenta));

const saldosDesde = async (antes: number[]) => (await saldos()).map((saldo, i) => saldo - antes[i]!);

/** La variación según el auxiliar y según el mayor (desde `antes`), en centavos. */
const variacion = async (c: Cadena, antes: number[]) => [
  await variacionDelAuxiliar([c.cicloId, c.y, c.z]),
  (await saldosDesde(antes))[1],
];

describe('reabrir solo Z con Y cerrado', () => {
  it('a Z le vuelve su parte de variación, y reabrir Y no se la da otra vez', async () => {
    const antes = await saldos();
    const c = await cadena();
    await cerrarYRecalcular(c, [c.z, c.y]);
    expect(await centavosDe(c.cicloId, c.y, c.z)).toEqual([2250, 250, 250]);
    expect(await variacion(c, antes)).toEqual([250, 250]);

    await e.reabrir(c.z);

    expect(await centavosDe(c.y, c.z)).toEqual([250, 375]);
    expect(await e.ajustesDe(c.z)).toContainEqual({ tratamiento: 'desde_variacion', monto: '1.25', compensa: false });
    expect(await variacion(c, antes)).toEqual([125, 125]);
    const deZ = await e.ajustesDe(c.z);

    await e.reabrir(c.y);

    expect(await centavosDe(c.cicloId, c.y, c.z)).toEqual([2250, 375, 375]);
    // La única fila nueva saca de Y lo que Z ya había recibido: Z no cambia.
    expect(await e.ajustesDe(c.z)).toEqual([...deZ, { tratamiento: 'a_variacion', monto: '1.25', compensa: true }]);
    expect(await variacion(c, antes)).toEqual([0, 0]);
  });
});

const ORDENES: Array<[Nombre, Nombre, Nombre]> = [
  ['x', 'y', 'z'],
  ['x', 'z', 'y'],
  ['y', 'x', 'z'],
  ['y', 'z', 'x'],
  ['z', 'x', 'y'],
  ['z', 'y', 'x'],
];

describe('X, Y y Z cerrados con un recálculo de Q10.00', () => {
  it('los seis órdenes de reapertura terminan en X 7.50, Y 1.25, Z 1.25 y variación 0', async () => {
    const mayores: number[][] = [];
    for (const orden of ORDENES) {
      const antes = await saldos();
      const c = await cadena();
      await cerrarYRecalcular(c, [c.z, c.y, c.cicloId]);
      expect(await variacion(c, antes)).toEqual([1000, 1000]);

      for (const nombre of orden) await e.reabrir(idDe(c, nombre));

      expect(await centavosDe(c.cicloId, c.y, c.z), orden.join()).toEqual([2250, 375, 375]);
      expect(await variacion(c, antes), orden.join()).toEqual([0, 0]);
      mayores.push(await saldosDesde(antes));
    }
    expect(mayores).toEqual(ORDENES.map(() => mayores[0]));
  });

  it('abriendo Z, luego Y y luego X, la variación pasa por 8.75, 7.50 y 0', async () => {
    const antes = await saldos();
    const c = await cadena();
    await cerrarYRecalcular(c, [c.z, c.y, c.cicloId]);
    const pasos: unknown[] = [];

    for (const id of [c.z, c.y, c.cicloId]) {
      await e.reabrir(id);
      pasos.push(await variacion(c, antes));
    }

    expect(pasos).toEqual([
      [875, 875],
      [750, 750],
      [0, 0],
    ]);
  });
});

describe('lo que se divide después y lo que no recibe', () => {
  it('Y dividido después de recibir su parte se la lleva a Z, y reabrir X no la da otra vez', async () => {
    const antes = await saldos();
    const x = await e.cicloAplicado();
    const y = await dividirA(x.cicloId, x, { cantidad: '1000', fecha: '2026-07-01' });
    const [cosechaDeY] = await cerrarYRecalcular(x, [y, x.cicloId]);
    await e.reabrir(y);
    expect(await centavosDe(x.cicloId, y)).toEqual([1500, 750]);
    await anularCosecha(cosechaDeY!);
    // La división no puede ser anterior a lo recibido, que lleva la fecha de la reapertura.
    const z = await dividirA(y, x, { cantidad: '500', fecha: hoy() });
    expect(await centavosDe(y, z)).toEqual([375, 375]);

    await e.reabrir(x.cicloId);

    expect(await centavosDe(x.cicloId, y, z)).toEqual([2250, 375, 375]);
    expect(await variacion({ ...x, y, z }, antes)).toEqual([0, 0]);
  });

  it('una división al_origen no recibe nada al reabrir, y todo vuelve al reabrir X', async () => {
    const antes = await saldos();
    const x = await e.cicloAplicado();
    await fijarPoliticaDeCostoTardio(entorno, e.escenario.cuenta.empresaId, 'al_origen');
    const y = await dividirA(x.cicloId, x, { cantidad: '1000', fecha: '2026-07-01' });
    await fijarPoliticaDeCostoTardio(entorno, e.escenario.cuenta.empresaId, 'repartir');
    await cerrarYRecalcular(x, [y, x.cicloId]);

    const reabierto = await e.reabrir(y);

    expect(await centavosDe(x.cicloId, y)).toEqual([1500, 500]);
    expect(await e.ajustesDe(y)).toEqual([]);
    expect(reabierto.avisos.map((aviso) => aviso.codigo)).not.toContain('variacion_devuelta_al_ciclo');
    expect((await variacion({ ...x, y, z: y }, antes))[1]).toBe(1000);
    await e.reabrir(x.cicloId);
    expect(await centavosDe(x.cicloId, y)).toEqual([2500, 500]);
    expect(await variacion({ ...x, y, z: y }, antes)).toEqual([0, 0]);
  });
});
