/** PRO-3: las partidas de los lotes, sus pérdidas, su anulación y la variación; y la pregunta de sueldos y gas. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste } from './soporte/escenario-de-ajustes.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { anotar, anular, gasto, lote, loteA2 } from './soporte/escenario-de-lotes.js';
import { prepararMermelada } from './soporte/escenario-de-mermelada.js';
import { comprar } from './soporte/escenario-de-produccion.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';

const PREGUNTA = '/api/produccion/pregunta-de-costos';

const entorno = usarEntornoApi();
let escenario: Awaited<ReturnType<typeof armarHechosDeLotes>>;
let base: typeof escenario.base;
let e: typeof escenario.e;
let aprobador: typeof escenario.aprobador;
let cambios: typeof escenario.cambios;
let hechosSinContabilizar: typeof escenario.hechosSinContabilizar;

beforeAll(async () => {
  escenario = await armarHechosDeLotes(entorno, 'hechoslotes');
  ({ base, e, aprobador, cambios, hechosSinContabilizar } = escenario);
});

const TODAS = ['producto', 'materia', 'manoDeObra', 'indirectos'] as const;

describe('la partida de un lote', () => {
  it('A1: el producto a 1,340.00 contra sus ingredientes, la mano de obra y el gas; anularlo la deshace', async () => {
    const m = await prepararMermelada(e);
    let ordenId = '';

    const hecho = await cambios([...TODAS], async () => {
      const datos = lote(e, m, { consumos: gasto(m, { fresaUsada: '80' }) });
      ordenId = (await anotar(e.cuenta.propietario, datos)).orden.id;
    });
    expect(hecho).toEqual([134_000, -113_000, -15_000, -6_000]);

    const deshecho = await cambios([...TODAS], async () => {
      expect((await anular(e.cuenta.propietario, ordenId)).estado).toBe(200);
    });
    expect(deshecho).toEqual([-134_000, 113_000, 15_000, 6_000]);
    expect(await hechosSinContabilizar()).toEqual([]);
  });

  it('A2: la pérdida aprobada sale a su cuenta y del inventario de lo que se perdió', async () => {
    const m = await prepararMermelada(e);

    const hecho = await cambios([...TODAS, 'perdidas'], async () => {
      const { orden } = await anotar(e.cuenta.propietario, loteA2(e, m));
      expect((await aprobarAjuste(aprobador, orden.perdidas[0].ajusteId)).estado).toBe(200);
    });

    expect(hecho).toEqual([127_400, -113_000, -15_000, -6_000, 6_600]);
    expect(await hechosSinContabilizar()).toEqual([]);
  });

  it('si la fresa resulta más cara después, lo ya usado en el lote va a la variación', async () => {
    const m = await prepararMermelada(e);
    await anotar(e.cuenta.propietario, lote(e, m));

    const hecho = await cambios(['materia', 'variacion', 'producto'], () =>
      comprar(e, { articuloId: m.fresa, cantidad: '200', costoTotal: '2400.00' }),
    );

    // 75 libras que costaban 8.00 pasan a 10.00: 150.00 salen del inventario a la variación; el producto no cambia.
    expect(hecho).toEqual([225_000, 15_000, 0]);
    expect(await hechosSinContabilizar()).toEqual([]);
  });

  it('las clases de costo se ofrecen para enlazar', async () => {
    const respuesta = await base.propietario.get('/api/contabilidad/enlaces/llaves/costos_pasados_a_produccion');

    expect(respuesta.cuerpo).toEqual([
      { llave: 'gastos_indirectos', nombre: 'Gastos indirectos', activo: true },
      { llave: 'mano_de_obra', nombre: 'Mano de obra', activo: true },
    ]);
  });
});

describe('la pregunta de sueldos y gas', () => {
  const nueva = (usuario: string, modulos: string[]) =>
    darDeAltaCuenta(entorno, {
      nombre: usuario,
      usuario,
      modulos: ['terceros', 'inventarios', 'produccion', ...modulos],
    });

  it('la contesta una vez quien tiene el permiso y queda en la auditoría con su motivo', async () => {
    const cuenta = await nueva('preguntacostos', ['contabilidad']);
    const { propietario } = cuenta;
    const cocina = await crearUsuarioConPermisos(entorno, cuenta, {
      ...{ nombres: 'Carla', apellidos: 'Cocina', permisos: ['produccion.ordenes.crear'] },
    });
    expect((await cocina.get(PREGUNTA)).estado).toBe(403);
    expect((await cocina.post(PREGUNTA, { incluir: true })).estado).toBe(403);
    expect((await propietario.get(PREGUNTA)).cuerpo).toEqual({ preguntar: true });

    expect((await propietario.post(PREGUNTA, { incluir: false })).estado).toBe(204);

    expect((await propietario.get(PREGUNTA)).cuerpo).toEqual({ preguntar: false });
    const otraVez = await propietario.post(PREGUNTA, { incluir: true });
    expect(otraVez.cuerpo.error.codigo).toBe('pregunta_ya_contestada');
    const rastro = await comoPropietario(
      `select motivo from core.auditoria where empresa_id = $1 and recurso = 'produccion.configuracion'`,
      [cuenta.empresaId],
    );
    expect(rastro).toEqual([{ motivo: 'Respuesta inicial de la empresa' }]);
  });

  it('sin contabilidad no se pregunta ni se admite respuesta', async () => {
    const { propietario } = await nueva('sincontabilidad', []);

    expect((await propietario.get(PREGUNTA)).cuerpo).toEqual({ preguntar: false });
    expect((await propietario.post(PREGUNTA, { incluir: true })).estado).toBe(422);
  });
});
