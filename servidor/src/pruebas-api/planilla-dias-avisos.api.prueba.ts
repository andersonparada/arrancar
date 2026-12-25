import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'diaavisos');
  await cultivos.jornalesDePlanilla(e.cuenta);
});

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

const sesion = async () => (await e.cuenta.propietario.get('/api/sesion')).cuerpo;

const formaEnLaPantalla = async () => {
  const consulta = `cuadrillaId=${e.cuadrillaId}&localidadId=${e.escenario.localidadId}&fecha=2026-05-11`;
  const { cuerpo } = await e.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta}`);
  return cuerpo.formas.find((f: { formaDeLaborId: string }) => f.formaDeLaborId === e.deshije);
};

const rentabilidad = async () => {
  const { estado, cuerpo } = await e.cuenta.propietario.get(
    '/api/cultivos/reportes/rentabilidad?desde=2026-01-01&hasta=2026-12-31',
  );
  expect(estado, JSON.stringify(cuerpo)).toBe(200);
  return cuerpo.notas as string[];
};

const destinoDeDeshije = (destino: string | null) =>
  comoPropietario(`update planilla.labores set destino_del_costo = $1 where empresa_id = $2 and nombre = 'Deshije'`, [
    destino,
    e.cuenta.empresaId,
  ]);

describe('Lo que las pantallas necesitan del día con Cultivos', () => {
  it('la sesión dice desde cuándo los jornales se anotan en el día, para no pedirlos en «Registrar labor»', async () => {
    expect(JSON.stringify(await sesion())).toContain(`"cultivos.jornales.de_planilla_desde":"${cultivos.DESDE}"`);
  });

  it('una labor de administración o de ventas no se ofrece en una siembra', async () => {
    await destinoDeDeshije('administracion');
    expect(await formaEnLaPantalla()).not.toHaveProperty('enSiembra');

    await destinoDeDeshije('ventas');
    expect(await formaEnLaPantalla()).not.toHaveProperty('enSiembra');

    await destinoDeDeshije('produccion');
    expect((await formaEnLaPantalla()).enSiembra).toBe(true);
  });

  it('sin labores del día la rentabilidad no dice nada; con ellas sin planilla aprobada, que falta sumarlas', async () => {
    const nota = 'Falta sumar la mano de obra de los días cuya planilla no se ha aprobado.';
    expect(await rentabilidad()).not.toContain(nota);

    const [uno] = e.gente as [string];
    const respuesta = await e.cuenta.propietario.post(
      dias.RUTA_DE_DIAS,
      dias.cuerpoDelDia(e.escenario, {
        cuadrillaId: e.cuadrillaId,
        fecha: '2026-05-11',
        personas: [dias.presente(uno)],
        tarjetas: [dias.tarjeta(e.deshije, [uno], { lugar: cultivos.enLaSiembra(e.cicloId, e.lotes[0]) })],
      }),
    );
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);

    expect(await rentabilidad()).toContain(nota);
  });
});
