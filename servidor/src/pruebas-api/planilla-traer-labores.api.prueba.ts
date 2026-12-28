/** «Traer de Cultivos»: el destino de las labores nuevas depende de dónde salen los jornales de las siembras. */
import { afterAll, describe, expect, it } from 'vitest';
import { jornalesDePlanilla, quitarElOrigen } from './planilla-dias-cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
type Labor = { id: string; destinoDelCosto: string | null };

const cuentaConCultivos = (usuario: string) =>
  darDeAltaCuenta(entorno, {
    nombre: `Finca ${usuario}`,
    usuario,
    modulos: ['terceros', 'inventarios', 'parcelas', 'planilla', 'cultivos'],
  });

async function tipoDeLabor({ propietario }: CuentaDePrueba): Promise<void> {
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Labores', orden: 90, activo: true });
  const banderas = { aplicaInsumos: false, esCosecha: false, esTransformacion: false };
  const tipo = await propietario.post('/api/cultivos/tipos-de-labor', {
    ...{ nombre: 'Chapeo de ronda', rubroId: rubro.cuerpo.id, activo: true },
    ...banderas,
  });
  expect(tipo.estado, JSON.stringify(tipo.cuerpo)).toBe(201);
}

/** Los destinos distintos de las labores que creó al traer un tipo de labor nuevo. */
async function destinosDeLasTraidas(cuenta: CuentaDePrueba): Promise<(string | null)[]> {
  const { propietario } = cuenta;
  await tipoDeLabor(cuenta);
  const traidas = await propietario.post('/api/planilla/labores/traer-de-cultivos', {});
  expect(traidas.cuerpo.creadas, JSON.stringify(traidas.cuerpo)).toBeGreaterThan(0);
  const labores = (await propietario.get('/api/planilla/labores')).cuerpo as { destinoDelCosto: string | null }[];
  return [...new Set(labores.map(({ destinoDelCosto }) => destinoDelCosto))];
}

afterAll(async () => {
  await quitarElOrigen();
});

describe('traer las labores de Cultivos', () => {
  it('con los jornales en Cultivos quedan sin destino: el mismo trabajo no llega también a la bolsa', async () => {
    expect(await destinosDeLasTraidas(await cuentaConCultivos('traercultivos'))).toEqual([null]);
  });

  it('con los jornales saliendo de Planilla nacen como trabajo común del campo', async () => {
    const cuenta = await cuentaConCultivos('traerplanilla');
    await jornalesDePlanilla(cuenta);

    expect(await destinosDeLasTraidas(cuenta)).toEqual(['comun_del_campo']);
  });

  it('las ya enlazadas sin destino pasan a trabajo común al traer de nuevo, con su rastro', async () => {
    const cuenta = await cuentaConCultivos('traerluego');
    expect(await destinosDeLasTraidas(cuenta)).toEqual([null]);
    await jornalesDePlanilla(cuenta);
    const permisos = ['planilla.labores.ver', 'planilla.labores.crear'];
    const soloCrea = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Solo', apellidos: 'Crea', permisos });

    const sinEditar = await soloCrea.post('/api/planilla/labores/traer-de-cultivos', {});
    const conEditar = await cuenta.propietario.post('/api/planilla/labores/traer-de-cultivos', {});

    expect(sinEditar.cuerpo).toEqual({ creadas: 0, enlazadas: 0, conDestino: 0, saltadas: [] });
    expect(conEditar.cuerpo).toEqual({ creadas: 0, enlazadas: 0, conDestino: 1, saltadas: [] });
    const labores = (await cuenta.propietario.get('/api/planilla/labores')).cuerpo as Labor[];
    expect(labores.map(({ destinoDelCosto }) => destinoDelCosto)).toEqual(['comun_del_campo']);
    const rastro = await comoPropietario(`select accion from core.auditoria where registro_id = $1`, [labores[0]!.id]);
    expect(rastro).toEqual([{ accion: 'corregir' }]);
  });
});
