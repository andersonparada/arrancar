import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  CAJAS,
  NUMERACIONES,
  TURNOS,
  VENTAS,
  prepararVentas,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeVentas;

/** Una caja nueva con su turno abierto, que el vendedor y el encargado pueden usar. */
async function cajaConTurno(nombre: string): Promise<string> {
  const { propietario } = e.cuenta;
  const cajaId = (await propietario.post(CAJAS, { nombre, localidadId: null, bodegaId: null, activa: true })).cuerpo.id;
  await propietario.post(TURNOS, { cajaId, fondoInicial: '0.00' });
  for (const id of [e.vendedorId, e.encargadoId]) {
    await propietario.put(`${CAJAS}/accesos/${id}`, { cajaIds: [e.cajaId, cajaId] });
  }
  return cajaId;
}

const numeroDe = (impreso: string) => Number(impreso.split('-').pop());
const vendiendoEn = (cajaId: string, cantidad: number) =>
  Promise.all(Array.from({ length: cantidad }, () => e.vendedor.post(VENTAS, ventaDe(e, { cajaId }))));

beforeAll(async () => {
  e = await prepararVentas(entorno, 'VentasConcurrencia');
});

describe('varias ventas a la vez: sin números repetidos ni huecos', () => {
  it('cincuenta ventas simultáneas en la misma caja y forma reciben del 1 al 50', async () => {
    const respuestas = await vendiendoEn(e.cajaId, 50);

    expect(respuestas.map((r) => r.estado)).toEqual(Array(50).fill(201));
    const numeros = respuestas.map((r) => numeroDe(r.cuerpo.numeroImpreso)).sort((a, b) => a - b);
    expect(numeros).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(new Set(respuestas.map((r) => r.cuerpo.numeroImpreso)).size).toBe(50);
  });

  it('dos cajas con su propia numeración llevan cada una su serie, en paralelo', async () => {
    const cajaB = await cajaConTurno('Caja B');
    const propia = await e.cuenta.propietario.post(NUMERACIONES, {
      nombre: 'Mostrador de la caja B',
      documento: 'venta',
      formaId: e.formaId,
      cajaId: cajaB,
      prefijo: 'CB',
    });
    expect(propia.estado).toBe(201);

    const [deLaUno, deLaB] = await Promise.all([vendiendoEn(e.cajaId, 15), vendiendoEn(cajaB, 15)]);

    const impresos = (lista: typeof deLaB) => lista.map((r) => r.cuerpo.numeroImpreso as string).sort();
    expect(impresos(deLaB)).toEqual(
      Array.from({ length: 15 }, (_, i) => `CB-${String(i + 1).padStart(6, '0')}`).sort(),
    );
    expect(impresos(deLaUno).every((impreso) => impreso.startsWith('CV-'))).toBe(true);
    expect(new Set(deLaUno.map((r) => r.cuerpo.numeroImpreso)).size).toBe(15);
  });

  it('reemplazar la numeración de una caja mientras se vende en ella: la venta toma la nueva o falla, nunca la general', async () => {
    const cajaC = await cajaConTurno('Caja C');
    const vieja = await e.cuenta.propietario.post(NUMERACIONES, {
      nombre: 'Mostrador de la caja C',
      documento: 'venta',
      formaId: e.formaId,
      cajaId: cajaC,
      prefijo: 'CX',
    });

    const [reemplazo, ...ventas] = await Promise.all([
      e.cuenta.propietario.post(`${NUMERACIONES}/${vieja.cuerpo.id}/reemplazar`, {
        nombre: 'Nueva de la caja C',
        prefijo: 'CY',
      }),
      ...Array.from({ length: 12 }, () => e.vendedor.post(VENTAS, ventaDe(e, { cajaId: cajaC }))),
    ]);

    expect(reemplazo.estado).toBe(201);
    const hechas = ventas.filter((r) => r.estado === 201);
    const fallidas = ventas.filter((r) => r.estado !== 201);
    expect(hechas.length).toBeGreaterThan(0);
    expect(hechas.every((r) => /^C[XY]-/.test(r.cuerpo.numeroImpreso))).toBe(true);
    expect(fallidas.every((r) => r.estado === 409 && r.cuerpo.error.codigo === 'numeracion_cambiada')).toBe(true);
    const [general] = await comoPropietario<{ n: string }>(
      `select count(*) n from cuentas_por_cobrar.ventas where caja_id = $1 and numero_impreso like 'CV-%'`,
      [cajaC],
    );
    expect(general!.n).toBe('0');
  });

  it('al inactivar la numeración de la caja, la venta cae en la general solo después de confirmarse el cambio', async () => {
    const cajaD = await cajaConTurno('Caja D');
    const propia = await e.cuenta.propietario.post(NUMERACIONES, {
      nombre: 'Mostrador de la caja D',
      documento: 'venta',
      formaId: e.formaId,
      cajaId: cajaD,
      prefijo: 'CD',
    });
    const antes = await e.vendedor.post(VENTAS, ventaDe(e, { cajaId: cajaD }));
    await e.cuenta.propietario.put(`${NUMERACIONES}/${propia.cuerpo.id}`, {
      nombre: 'Mostrador de la caja D',
      prefijo: 'CD',
      cajaId: cajaD,
      activa: false,
    });

    const despues = await e.vendedor.post(VENTAS, ventaDe(e, { cajaId: cajaD }));

    expect(antes.cuerpo.numeroImpreso).toBe('CD-000001');
    expect(despues.cuerpo.numeroImpreso).toMatch(/^CV-/);
  });
});
