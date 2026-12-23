/**
 * Cultivos CC-1: la superficie cultivable de la finca no cuenta dos veces un terreno y sus divisiones
 * (`diseno-centros-de-costo.md` §4.1), en la propuesta del reparto de la bolsa y en la ficha de la parcela.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import {
  RUTA_DE_PARCELAS,
  crearLocalidadDePrueba,
  cuerpoDeMedicion,
  cuerpoDeParcela,
} from './soporte/escenario-de-parcelas.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let contador = 0;

const propietario = () => propietarioDe(e);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'superficie');
});

interface Terreno {
  manzanas: number;
  /** Sin `uso`, la división no abre período propio y hereda el del terreno. */
  madreId?: string;
  uso?: 'cultivo_anual' | 'pastoreo' | 'bosque';
  /** La superficie útil, si es menor que la total. */
  utiles?: number;
}

async function crearTerreno(
  localidadId: string,
  { manzanas, madreId, uso, utiles = manzanas }: Terreno,
): Promise<string> {
  contador += 1;
  const codigo = `SUP-${contador}`;
  const base = { localidadId, tipoId: e.siembras.tipoId };
  const cambios = { codigo, nombre: codigo, parcelaMadreId: madreId ?? null };
  const creada = await propietario().post(RUTA_DE_PARCELAS, cuerpoDeParcela(base, cambios));
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const id = creada.cuerpo.id as string;
  const medida = cuerpoDeMedicion({ cantidadOriginal: String(manzanas), cantidadUtil: String(utiles) });
  expect((await propietario().post(`${RUTA_DE_PARCELAS}/${id}/mediciones`, medida)).estado).toBe(201);
  if (uso) {
    const abierto = await propietario().post(`${RUTA_DE_PARCELAS}/${id}/usos`, { uso, desde: '2026-01-01' });
    expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
  }
  return id;
}

async function finca(): Promise<string> {
  contador += 1;
  return crearLocalidadDePrueba(propietario(), `SUP-F${contador}`);
}

/** Una factura de marzo asignada a la bolsa de la finca o a una siembra. */
async function asignar(destino: { localidadId?: string; cicloId?: string }, monto: string): Promise<void> {
  const fecha = '2026-03-10';
  const { lineaId } = await registrarFactura(e, { fechaEmision: fecha, fechaRecepcion: fecha });
  const origen = { origen: 'linea_de_compra', origenId: lineaId, monto, cicloId: null, ...destino };
  const creada = await propietario().post(RUTA_DE_ASIGNACIONES, cuerpoDeAsignacion(e, origen));
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
}

/** Q1,000.00 a la bolsa de la finca y la propuesta de reparto de marzo. */
async function propuestaDeMarzo(localidadId: string) {
  await asignar({ localidadId }, '1000');
  const respuesta = await propietario().get(
    `/api/cultivos/repartos/propuesta?localidadId=${localidadId}&mes=2026-03-01`,
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

/** Una siembra de esas manzanas en cada parcela, ya en curso por un costo pequeño. */
async function sembrar(localidadId: string, parcelas: string[], manzanas: string): Promise<void> {
  contador += 1;
  const escenario = { ...e.siembras, localidadId };
  const cuerpo = cuerpoDeCiclo(escenario, parcelas[0]!, {
    codigo: `SUP-C${contador}`,
    fechaDeSiembraPlaneada: '2026-02-01',
    parcelas: parcelas.map((parcelaId) => ({ parcelaId, cantidad: manzanas, unidad: 'manzana' })),
  });
  const ciclo = await propietario().post(RUTA_DE_CICLOS, cuerpo);
  expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
  await asignar({ cicloId: ciclo.cuerpo.id as string }, '100');
}

/** Los m² de tantas manzanas con la vara del INE (10,000 varas cuadradas por manzana). */
const manzanas = (cantidad: number) => cantidad * 10_000 * 0.835905 ** 2;

describe('el reparto de la bolsa en una finca con terreno y divisiones', () => {
  it('sembrada completa en sus divisiones no manda nada a gasto: el terreno no se suma a ellas', async () => {
    const localidadId = await finca();
    const terreno = await crearTerreno(localidadId, { manzanas: 100, uso: 'cultivo_anual' });
    const lotes = [
      await crearTerreno(localidadId, { manzanas: 50, madreId: terreno, uso: 'cultivo_anual' }),
      await crearTerreno(localidadId, { manzanas: 50, madreId: terreno, uso: 'cultivo_anual' }),
    ];
    await sembrar(localidadId, lotes, '50');

    const propuesta = await propuestaDeMarzo(localidadId);

    // Antes: 200 manzanas de superficie y la mitad de la bolsa (Q500.00) a gasto como tierra ociosa.
    expect(Number(propuesta.superficieUtilM2)).toBeCloseTo(manzanas(100), 0);
    expect(propuesta.montoNoAbsorbido).toBe('0.00');
    expect(propuesta.avisos).toEqual([]);
  });

  it('las divisiones sin uso heredan el del terreno y la que está en pastoreo se le resta', async () => {
    const localidadId = await finca();
    const terreno = await crearTerreno(localidadId, { manzanas: 100, uso: 'cultivo_anual' });
    await crearTerreno(localidadId, { manzanas: 20, madreId: terreno });
    await crearTerreno(localidadId, { manzanas: 40, madreId: terreno, uso: 'pastoreo' });

    const propuesta = await propuestaDeMarzo(localidadId);

    expect(Number(propuesta.superficieUtilM2)).toBeCloseTo(manzanas(60), 0);
  });

  it('el monte no se descuenta otra vez de una superficie útil que ya viene neta', async () => {
    const localidadId = await finca();
    const terreno = await crearTerreno(localidadId, { manzanas: 100, utiles: 88, uso: 'cultivo_anual' });
    await crearTerreno(localidadId, { manzanas: 12, madreId: terreno, uso: 'bosque' });
    await crearTerreno(localidadId, { manzanas: 44, madreId: terreno });

    const propuesta = await propuestaDeMarzo(localidadId);

    expect(Number(propuesta.superficieUtilM2)).toBeCloseTo(manzanas(88), 0);
    expect(propuesta.avisos).toEqual([]);
  });

  it('avisa, sin impedir nada, cuando las divisiones miden más que el terreno; también en su ficha', async () => {
    const localidadId = await finca();
    const terreno = await crearTerreno(localidadId, { manzanas: 100, uso: 'cultivo_anual' });
    const lote = await crearTerreno(localidadId, { manzanas: 52, madreId: terreno });
    await crearTerreno(localidadId, { manzanas: 52, madreId: terreno });

    const propuesta = await propuestaDeMarzo(localidadId);
    const ficha = (await propietario().get(`${RUTA_DE_PARCELAS}/${terreno}`)).cuerpo;
    const fichaDelLote = (await propietario().get(`${RUTA_DE_PARCELAS}/${lote}`)).cuerpo;

    expect(Number(propuesta.superficieUtilM2)).toBeCloseTo(manzanas(104), 0);
    const mensaje = `Las divisiones de ${ficha.nombre} suman 104 mz y el terreno mide 100 mz en total. Revise sus medidas.`;
    expect(propuesta.avisos).toEqual([{ codigo: 'divisiones_mayores_que_el_terreno', mensaje }]);
    expect(ficha.avisos).toContain(mensaje);
    expect(fichaDelLote.avisos).not.toContain(mensaje);
  });
});
