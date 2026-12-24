/** SOP-1d y 1e: lo que el servidor le dice a soporte que puede ofrecer es lo que después acepta. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { NUEVA, darDeAlta, esperarError, estrenar, ponerPorSoporte, type Alta } from './soporte/fin-del-alta.js';
import { soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();

const loQuePuede = async ({ empresaId }: Alta) =>
  (await soporteEn(entorno, empresaId)).get('/api/usuarios/alta-de-la-cuenta');

let alta: Alta;
let propietario: ClienteApi;

beforeAll(async () => {
  alta = await darDeAlta(entorno, 'Ofrece', 'duenaofrece');
});

describe('lo que puede soporte en una cuenta', () => {
  it('con el alta abierta solo dice que está abierta', async () => {
    expect((await loQuePuede(alta)).cuerpo).toEqual({ altaTerminada: false, recuperables: [], impedidos: [] });
  });

  it('terminada, solo ofrece a quien puede recuperar', async () => {
    propietario = await estrenar(entorno, 'duenaofrece');
    const empleado = { nombres: 'Persona', apellidos: 'Empleada', contrasena: NUEVA, empresaIds: [alta.empresaId] };
    expect((await propietario.post('/api/usuarios', empleado)).estado).toBe(201);

    expect((await loQuePuede(alta)).cuerpo).toEqual({
      altaTerminada: true,
      recuperables: [alta.propietarioId],
      impedidos: [],
    });
  });

  it('quien no es soporte no lo consulta', async () => {
    expect((await propietario.get('/api/usuarios/alta-de-la-cuenta')).estado).toBe(403);
  });

  it('a quien además es empleado de otra cuenta no lo ofrece, y el restablecimiento lo rechaza', async () => {
    const otra = await darDeAlta(entorno, 'Ajena', 'duenaajena');
    await comoPropietario('insert into core.empresa_usuarios (empresa_id, usuario_id) values ($1, $2)', [
      otra.empresaId,
      alta.propietarioId,
    ]);

    expect((await loQuePuede(alta)).cuerpo.recuperables).toEqual([]);
    esperarError(await ponerPorSoporte(entorno, alta, alta.propietarioId), 422, 'usuario_de_varias_cuentas');
  });
});

describe('con otra de las cuentas del propietario suspendida', () => {
  it('no lo ofrece y dice que hay que reactivarla; reactivada, lo ofrece', async () => {
    const primera = await darDeAlta(entorno, 'Suspendida', 'duenasuspendida');
    await estrenar(entorno, 'duenasuspendida');
    const segunda = await darDeAlta(entorno, 'Vigente', 'duenasuspendida');
    const suspender = (activa: boolean) =>
      entorno.soporte.patch(`/api/plataforma/cuentas/${primera.cuentaId}`, { activa });
    await comoPropietario('update core.cuentas set alta_terminada_en = now() where id = $1', [segunda.cuentaId]);
    expect((await suspender(false)).estado).toBeLessThan(300);

    const { cuerpo } = await loQuePuede(segunda);

    expect(cuerpo.recuperables).toEqual([]);
    expect(cuerpo.impedidos).toEqual([
      { usuarioId: segunda.propietarioId, motivo: expect.stringContaining('reactívela') },
    ]);
    expect((await suspender(true)).estado).toBeLessThan(300);
    expect((await loQuePuede(segunda)).cuerpo.recuperables).toEqual([segunda.propietarioId]);
  });
});
