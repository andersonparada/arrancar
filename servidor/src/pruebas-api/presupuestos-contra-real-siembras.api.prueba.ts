/** Lo que Cultivos llevó a las siembras se informa aparte del gasto (§9 del diseño de Presupuestos). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarProduccionContable } from './soporte/escenario-de-produccion-contable.js';
import { RUTA_DE_PRESUPUESTOS } from './soporte/presupuesto-contra-real.js';

const entorno = usarEntornoApi();
let produccion: Awaited<ReturnType<typeof armarProduccionContable>>;

beforeAll(async () => {
  produccion = await armarProduccionContable(entorno, 'presupuestosiembra', ['presupuestos']);
});

describe('las siembras en el presupuesto contra real', () => {
  it('muestra por mes los insumos aplicados, y la aplicación anulada se descuenta', async () => {
    const { propietario, nuevoCiclo, aplicar, anular } = produccion;
    const creado = await propietario.post(RUTA_DE_PRESUPUESTOS, {
      nombre: 'Año',
      mesInicial: '2026-01-01',
      meses: 12,
    });
    const siembras = async () =>
      (await propietario.get(`${RUTA_DE_PRESUPUESTOS}/${creado.cuerpo.id}/contra-real`)).cuerpo.siembras;
    const cicloId = await nuevoCiclo();
    await aplicar(cicloId);
    const segunda = await aplicar(cicloId, '2026-06-10');

    expect(await siembras()).toMatchObject({ insumos: '40.00', manoDeObra: '0.00', otros: '0.00' });

    await anular(`/api/cultivos/aplicaciones/${segunda}`);

    const resultado = await siembras();
    expect(resultado.insumos).toBe('20.00');
    expect(resultado.porMes[4]).toEqual({ mes: '2026-05-01', monto: '20.00' });
  });

  it('una plantación que entra en producción no borra lo invertido, ni anular su inicio lo duplica', async () => {
    const { propietario, plantacionConCosto } = produccion;
    const creado = await propietario.post(RUTA_DE_PRESUPUESTOS, {
      ...{ nombre: 'Con plantación', mesInicial: '2026-01-01', meses: 12 },
    });
    const siembras = async () =>
      (await propietario.get(`${RUTA_DE_PRESUPUESTOS}/${creado.cuerpo.id}/contra-real`)).cuerpo.siembras;
    const plantacion = await plantacionConCosto('PLANTA-1');
    const enFormacion = await siembras();

    const inicio = await propietario.post(`${plantacion}/iniciar-produccion`, { fecha: '2026-09-10' });

    expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
    expect(await siembras()).toEqual(enFormacion);
    const anulado = await propietario.post(`${plantacion}/anular-inicio`, { motivo: 'Se adelantó' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await siembras()).toEqual(enFormacion);
  });
});
