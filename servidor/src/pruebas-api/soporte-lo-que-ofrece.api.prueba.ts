/** SOP-1d: lo que el servidor le dice a soporte que puede ofrecer es lo que después acepta. */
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
    expect((await loQuePuede(alta)).cuerpo).toEqual({ altaTerminada: false, recuperables: [] });
  });

  it('terminada, solo ofrece a quien puede recuperar', async () => {
    propietario = await estrenar(entorno, 'duenaofrece');
    const empleado = { nombres: 'Persona', apellidos: 'Empleada', contrasena: NUEVA, empresaIds: [alta.empresaId] };
    expect((await propietario.post('/api/usuarios', empleado)).estado).toBe(201);

    expect((await loQuePuede(alta)).cuerpo).toEqual({ altaTerminada: true, recuperables: [alta.propietarioId] });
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
