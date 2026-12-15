/**
 * CU-6e: el costo que llega tarde a un ciclo dividido se reparte entre los dos ciclos (`diseno-cultivos.md` §22.3).
 * Con 1,000 de 4,000 m² la parte del ciclo nuevo es el 25 %.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { trasladarCostos } from '../modulos/cultivos/dominio/traslado-de-costos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import {
  FECHA_DE_LA_DIVISION,
  RUTA_DE_DIVISIONES,
  VARIABLE_DE_POLITICA,
  ayudantesDeDivision,
  fijarPoliticaDeCostoTardio,
} from './soporte/escenario-de-costo-tardio.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

const ANTES_DE_LA_DIVISION = '2026-06-15';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let a: ReturnType<typeof ayudantesDeDivision>;

const propietario = () => propietarioDe(e);
const sumar = (porRubro: Map<string, number>) => [...porRubro.values()].reduce((suma, valor) => suma + valor, 0);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'divtardio');
  a = ayudantesDeDivision(e);
});

afterAll(async () => {
  await entorno.soporte.delete(`/api/configuracion/${VARIABLE_DE_POLITICA}?nivel=empresa&motivo=Limpieza`);
});

describe('un costo anterior a la división registrado después', () => {
  it('se reparte: el ciclo nuevo recibe lo que le toca y el ajuste queda con fecha de la división', async () => {
    const origen = await a.cicloConCosto('100');
    const division = await a.dividir(origen);
    expect(sumar(await a.trasladosDe(division.cicloNuevoId))).toBe(2500);

    const tardio = await a.asignar(origen.cicloId, '40', { fecha: ANTES_DE_LA_DIVISION });

    expect(tardio.estado, JSON.stringify(tardio.cuerpo)).toBe(201);
    expect(sumar(await a.trasladosDe(division.cicloNuevoId))).toBe(3500);
    expect(sumar(await a.trasladosDe(origen.cicloId))).toBe(-3500);
    expect(await a.costoRealDe(origen.cicloId)).toBe(10_500);
    expect(await a.costoRealDe(division.cicloNuevoId)).toBe(3500);
    const ajustes = (await a.filasDe(division.cicloNuevoId)).filter(
      (fila) => fila.fechaDelHecho === ANTES_DE_LA_DIVISION,
    );
    expect(ajustes).toMatchObject([{ origen: 'traslado_entre_ciclos', monto: '10.00', fecha: FECHA_DE_LA_DIVISION }]);
    const ficha = await propietario().get(`${RUTA_DE_DIVISIONES}/${division.id}`);
    expect(ficha.cuerpo.monto).toBe('25.00');
    expect(ficha.cuerpo.ajustes).toMatchObject([
      {
        fecha: FECHA_DE_LA_DIVISION,
        fechaDelHecho: ANTES_DE_LA_DIVISION,
        causa: 'asignacion',
        tratamiento: 'al_ciclo',
        monto: '10.00',
      },
    ]);
    const traslados = (await a.filasDe(origen.cicloId)).filter((fila) => fila.traslado !== null);
    expect(traslados.map((fila) => fila.traslado?.tipo).sort()).toEqual(['ajuste', 'division']);
    expect(traslados.find((fila) => fila.traslado?.tipo === 'ajuste')?.traslado).toMatchObject({
      divisionId: division.id,
      otroCicloId: division.cicloNuevoId,
      causa: { origen: 'asignacion', fechaDelHecho: ANTES_DE_LA_DIVISION },
    });
  });

  it('un costo posterior a la división se queda en el origen', async () => {
    const origen = await a.cicloConCosto('100');
    const division = await a.dividir(origen);

    await a.asignar(origen.cicloId, '40', { fecha: '2026-07-10' });

    expect(sumar(await a.trasladosDe(division.cicloNuevoId))).toBe(2500);
    expect(await a.costoRealDe(origen.cicloId)).toBe(11_500);
  });
});

describe('anular un costo anterior a la división', () => {
  it('con «repartir» el ciclo nuevo devuelve su parte y el origen no queda en negativo', async () => {
    const origen = await a.cicloConCosto('100');
    const division = await a.dividir(origen);

    const anulada = await propietario().post(`${RUTA_DE_ASIGNACIONES}/${origen.asignacionId}/anular`, {
      motivo: 'Error',
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await a.costoRealDe(origen.cicloId)).toBe(0);
    expect(await a.costoRealDe(division.cicloNuevoId)).toBe(0);
  });

  it('con «al_origen» no hay ajuste: el costo anterior se queda en el origen', async () => {
    await fijarPoliticaDeCostoTardio(entorno, e.siembras.cuenta.empresaId, 'al_origen');
    const origen = await a.cicloConCosto('100');
    const division = await a.dividir(origen);
    const tardio = await a.asignar(origen.cicloId, '40', { fecha: ANTES_DE_LA_DIVISION });
    await entorno.soporte.delete(`/api/configuracion/${VARIABLE_DE_POLITICA}?nivel=empresa&motivo=Prueba`);

    expect(division.politicaDeCostoTardio).toBe('al_origen');
    expect(tardio.estado).toBe(201);
    expect(sumar(await a.trasladosDe(division.cicloNuevoId))).toBe(2500);
    expect(await a.costoRealDe(origen.cicloId)).toBe(11_500);
  });
});

describe('divisiones en cadena y repetidas', () => {
  it('X → Y → Z: el costo tardío llega hasta Z y cada división cumple su proporción', async () => {
    const x = await a.cicloConCosto('100');
    const primera = await a.dividir(x);
    const y = { ...x, cicloId: primera.cicloNuevoId };
    const segunda = await a.dividir(y, {
      fecha: '2026-08-01',
      parcelas: [{ parcelaId: x.parcelaId, cantidad: '500', unidad: 'm2' }],
    });

    await a.asignar(x.cicloId, '40', { fecha: ANTES_DE_LA_DIVISION });

    expect(await a.costoRealDe(x.cicloId)).toBe(10_500);
    expect(await a.costoRealDe(primera.cicloNuevoId)).toBe(1750);
    expect(await a.costoRealDe(segunda.cicloNuevoId)).toBe(1750);
  });

  it('dos divisiones del mismo origen se ajustan en orden, cada una con su proporción', async () => {
    const x = await a.cicloConCosto('120');
    const primera = await a.dividir(x);
    const segunda = await a.dividir(x, { fecha: '2026-07-15' });
    expect(await a.costoRealDe(primera.cicloNuevoId)).toBe(3000);
    expect(await a.costoRealDe(segunda.cicloNuevoId)).toBe(3000);

    await a.asignar(x.cicloId, '60', { fecha: ANTES_DE_LA_DIVISION });

    // La primera: 25 % de Q180 = Q45; la segunda: un tercio de lo que quedaba en X (Q135) = Q45.
    expect(await a.costoRealDe(primera.cicloNuevoId)).toBe(4500);
    expect(await a.costoRealDe(segunda.cicloNuevoId)).toBe(4500);
    expect(await a.costoRealDe(x.cicloId)).toBe(9000);
  });

  it('con varios costos anteriores, cada división sigue dando lo que daría dividir con todo el costo', async () => {
    const x = await a.cicloConCosto('120');
    const primera = await a.dividir(x);
    const segunda = await a.dividir(x, { fecha: '2026-07-15' });

    await a.asignar(x.cicloId, '60', { fecha: ANTES_DE_LA_DIVISION });
    await a.asignar(x.cicloId, '40', { fecha: ANTES_DE_LA_DIVISION });

    // Q220 en total: 25 % = Q55; un tercio de los Q165 que quedaban = Q55; lo demás, Q110.
    expect(await a.costoRealDe(primera.cicloNuevoId)).toBe(5500);
    expect(await a.costoRealDe(segunda.cicloNuevoId)).toBe(5500);
    expect(await a.costoRealDe(x.cicloId)).toBe(11_000);
  });
});

describe('el redondeo del ajuste', () => {
  it('con dos rubros, lo trasladado es siempre lo que daría dividir con todo el costo', async () => {
    const otroRubro = await a.crearRubro(`Insumos ${Date.now()}`);
    const origen = await a.cicloConCosto('0.10');
    await a.asignar(origen.cicloId, '0.10', { rubroId: otroRubro });
    const division = await a.dividir(origen);
    const filas = await a.filasDe(origen.cicloId);
    const base = new Map<string, number>();
    for (const fila of filas.filter((f) => f.origen === 'asignacion'))
      base.set(fila.rubroId, (base.get(fila.rubroId) ?? 0) + Math.round(Number(fila.monto) * 100));

    for (const rubroId of [e.rubroId, otroRubro, e.rubroId, otroRubro]) {
      await a.asignar(origen.cicloId, '0.01', { fecha: ANTES_DE_LA_DIVISION, rubroId });
      base.set(rubroId, (base.get(rubroId) ?? 0) + 1);
      const costos = [...base.entries()]
        .map(([id, centavos]) => ({ rubroId: id, centavos }))
        .sort((x, y) => (x.rubroId < y.rubroId ? -1 : 1));
      const esperado = new Map(
        trasladarCostos(costos, { trasladadaCentesimas: 100_000, delOrigenCentesimas: 400_000 }).map((t) => [
          t.rubroId,
          t.montoCentavos,
        ]),
      );

      expect(await a.trasladosDe(division.cicloNuevoId)).toEqual(esperado);
    }
  });
});

describe('el ciclo nuevo ya cerrado', () => {
  it('una operación manual anterior a la división se rechaza; con fecha posterior se acepta', async () => {
    const origen = await a.cicloConCosto('100');
    const division = await a.dividir(origen);
    await comoPropietario(
      "update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = '2026-12-01' where id = $1",
      [division.cicloNuevoId],
    );

    const antes = await a.asignar(origen.cicloId, '40', { fecha: ANTES_DE_LA_DIVISION });
    const despues = await a.asignar(origen.cicloId, '40', { fecha: '2026-07-10' });

    expect(antes.estado).toBe(422);
    expect(antes.cuerpo.error.codigo).toBe('ciclo_de_la_division_cerrado');
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(201);
  });
});

describe('a la vez que dividir', () => {
  it.each([1, 2, 3])(
    'un costo anterior a la división (vuelta %i) termina repartido, se registre antes o después',
    async () => {
      const origen = await a.cicloConCosto('100');

      const [division, tardio] = await Promise.all([
        propietario().post(`/api/cultivos/ciclos/${origen.cicloId}/dividir`, a.cuerpoDeDivision(origen.parcelaId)),
        a.asignar(origen.cicloId, '40', { fecha: ANTES_DE_LA_DIVISION }),
      ]);

      expect([division.estado, tardio.estado], JSON.stringify([division.cuerpo, tardio.cuerpo])).toEqual([201, 201]);
      expect(sumar(await a.trasladosDe(division.cuerpo.cicloNuevoId))).toBe(3500);
      expect(await a.costoRealDe(origen.cicloId)).toBe(10_500);
    },
  );
});

describe('anular una división con ajustes', () => {
  it('devuelve todo al origen, ajustes incluidos', async () => {
    const origen = await a.cicloConCosto('100');
    const division = await a.dividir(origen);
    await a.asignar(origen.cicloId, '40', { fecha: ANTES_DE_LA_DIVISION });

    const anulada = await propietario().post(`${RUTA_DE_DIVISIONES}/${division.id}/anular`, { motivo: 'Me equivoqué' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await a.costoRealDe(origen.cicloId)).toBe(14_000);
    expect(await a.costoRealDe(division.cicloNuevoId)).toBe(0);
  });

  it('con una división posterior del mismo origen se rechaza hasta deshacer la más reciente', async () => {
    const origen = await a.cicloConCosto('100');
    const primera = await a.dividir(origen);
    const segunda = await a.dividir(origen, { fecha: '2026-07-15' });

    const rechazada = await propietario().post(`${RUTA_DE_DIVISIONES}/${primera.id}/anular`, { motivo: 'Primero' });
    const reciente = await propietario().post(`${RUTA_DE_DIVISIONES}/${segunda.id}/anular`, { motivo: 'Segundo' });
    const ahora = await propietario().post(`${RUTA_DE_DIVISIONES}/${primera.id}/anular`, { motivo: 'Primero' });

    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('division_con_divisiones_posteriores');
    expect([reciente.estado, ahora.estado]).toEqual([200, 200]);
    expect(await a.costoRealDe(origen.cicloId)).toBe(10_000);
  });

  it('después de «al_origen», todo vuelve al origen', async () => {
    await fijarPoliticaDeCostoTardio(entorno, e.siembras.cuenta.empresaId, 'al_origen');
    const origen = await a.cicloConCosto('100');
    const division = await a.dividir(origen);
    await a.asignar(origen.cicloId, '40', { fecha: ANTES_DE_LA_DIVISION });
    await entorno.soporte.delete(`/api/configuracion/${VARIABLE_DE_POLITICA}?nivel=empresa&motivo=Prueba`);

    const anulada = await propietario().post(`${RUTA_DE_DIVISIONES}/${division.id}/anular`, { motivo: 'Error' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await a.costoRealDe(origen.cicloId)).toBe(14_000);
  });
});
