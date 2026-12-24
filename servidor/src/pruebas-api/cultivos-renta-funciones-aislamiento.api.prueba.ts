/**
 * CU-5de: `renglones_cosechados_del_ciclo` y `rentas_vigentes_de_contrato` son `security definer`, se saltan la RLS y
 * solo las separa por empresa su filtro por `app.empresa_id`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarRentaAlCerrar, PORCENTAJE, type RentaAlCerrar } from './soporte/escenario-de-renta-al-cerrar.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let r: RentaAlCerrar;
let ajena: CuentaDePrueba;
let cicloId = '';
let contratoId = '';

beforeAll(async () => {
  r = await armarRentaAlCerrar(entorno, 'rentaaislamiento');
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Renta ajena',
    usuario: 'propietariorentaajena',
    modulos: ['terceros'],
  });
  await r.fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
  const cultivoId = await r.cultivoCon('Milpa', [{ codigo: 'MAIZ' }]);
  const siembra = await r.sembrar({ cultivoId, cosechas: [['MAIZ', '50']], pactado: 'MAIZ' });
  ({ cicloId, contratoId } = siembra);
  // Un devengo a mano y el ajuste del cierre: las dos ramas de `rentas_vigentes_de_contrato`.
  expect((await r.devengar(siembra, 'MAIZ')).estado).toBe(201);
  const cierre = await r.cerrar(cicloId);
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
});

afterAll(() => r.restablecer());

const CONSULTAS = {
  renglones_cosechados_del_ciclo: () => ({
    sql: 'select * from cultivos.renglones_cosechados_del_ciclo($1)',
    parametros: [cicloId],
  }),
  rentas_vigentes_de_contrato: () => ({
    sql: 'select * from cultivos.rentas_vigentes_de_contrato($1)',
    parametros: [contratoId],
  }),
};

describe.each(Object.entries(CONSULTAS))('cultivos.%s', (nombre, consulta) => {
  const filas = async (sesion: { cuentaId: string; empresaId: string }) =>
    (await comoAplicacion(sesion, consulta())).length;

  it('solo responde con su empresa activa', async () => {
    const propia = r.e.siembras.cuenta;

    expect(await filas(propia)).toBeGreaterThan(0);
    expect(await filas(ajena)).toBe(0);
    expect(await filas({ cuentaId: propia.cuentaId, empresaId: '' })).toBe(0);
  });

  it('la ejecuta la aplicación y no public', async () => {
    const [permisos] = await comoPropietario(
      `select has_function_privilege('public', $1, 'execute') as publico,
              has_function_privilege('arrancar_app', $1, 'execute') as aplicacion`,
      [`cultivos.${nombre}(uuid)`],
    );

    expect(permisos).toEqual({ publico: false, aplicacion: true });
  });
});

describe('CU-7h: la lectura única de lo cosechado', () => {
  it('dice la parcela de cada renglón y no queda la otra función', async () => {
    const filas = await comoAplicacion(r.e.siembras.cuenta, CONSULTAS.renglones_cosechados_del_ciclo());
    const otras = await comoPropietario(
      `select proname from pg_proc where proname = 'cosechado_del_articulo_por_parcela'`,
      [],
    );

    expect(Object.keys(filas[0] as object).sort()).toEqual(['articulo_id', 'cantidad', 'fecha', 'papel', 'parcela_id']);
    expect(otras).toEqual([]);
  });
});
