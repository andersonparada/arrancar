import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PARCELAS as RUTA,
  crearLocalidadDePrueba,
  cuerpoDeMedicion,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';

/**
 * Avisos que `docs/modulos/diseno-parcelas.md` promete (§4.2 sobre porciones registrales y §3.1 sobre el uso de una
 * madre con hijas) y que la QA de punta a punta no encontró en el servidor. Cada prueba usa `it.fails`: hoy el aviso
 * no existe, así que la prueba «falla» y la corrida pasa; cuando se programe el aviso la prueba empezará a fallar y
 * habrá que quitar el `.fails`.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let base: { localidadId: string; tipoId: string };

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'QA avisos pendientes',
    usuario: 'propietarioavisos',
    modulos: ['terceros', 'parcelas'],
  });
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'AVI-1'),
    tipoId: await tipoDeParcelaDePrueba(cuenta.propietario),
  };
});

const fincaRegistral = async (superficieRegistralM2: string) =>
  (
    await cuenta.propietario.post('/api/empresas/inmuebles', {
      nombre: `Finca de ${superficieRegistralM2} m2`,
      situacionRegistral: 'posesorio',
      documentoPosesorio: 'Derechos posesorios',
      titularidad: 'propia',
      superficieRegistralM2,
    })
  ).cuerpo.id as string;

const avisosDe = async (id: string): Promise<string[]> =>
  ((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.avisos ?? []) as string[];

describe('avisos que el diseño promete y faltan (QA de Parcelas)', () => {
  it.fails('avisa si la porción de una parcela pasa la superficie registral de su finca', async () => {
    const finca = await fincaRegistral('1000.00');
    const creada = await cuenta.propietario.post(
      RUTA,
      cuerpoDeParcela(base, {
        codigo: 'AV-1',
        nombre: 'Porción enorme',
        inmuebles: [{ inmuebleId: finca, superficieM2: '999999.00' }],
      }),
    );
    expect(creada.estado).toBe(201);

    expect((await avisosDe(creada.cuerpo.id)).length).toBeGreaterThan(0);
  });

  it.fails('avisa si la suma de las porciones no coincide con la superficie total de la parcela', async () => {
    const finca = await fincaRegistral('100000.00');
    const creada = await cuenta.propietario.post(
      RUTA,
      cuerpoDeParcela(base, {
        codigo: 'AV-2',
        nombre: 'Porción distinta del total',
        medicion: cuerpoDeMedicion({ cantidadOriginal: '1', unidadOriginal: 'hectarea' }),
        inmuebles: [{ inmuebleId: finca, superficieM2: '3000.00' }],
      }),
    );
    expect(creada.estado).toBe(201);

    expect((await avisosDe(creada.cuerpo.id)).length).toBeGreaterThan(0);
  });

  it.fails('avisa en la ficha de una madre con hijas activas que ella tiene un uso vigente', async () => {
    const madre = await cuenta.propietario.post(
      RUTA,
      cuerpoDeParcela(base, { codigo: 'AV-3', nombre: 'Madre con uso' }),
    );
    await cuenta.propietario.post(
      RUTA,
      cuerpoDeParcela(base, { codigo: 'AV-3A', nombre: 'Hija', parcelaMadreId: madre.cuerpo.id }),
    );
    const abierto = await cuenta.propietario.post(`${RUTA}/${madre.cuerpo.id}/usos`, {
      uso: 'pastoreo',
      desde: '2026-01-01',
    });
    expect(abierto.estado).toBe(201);

    expect((await avisosDe(madre.cuerpo.id)).length).toBeGreaterThan(0);
  });
});
