/** SOP-1e: lo que se le negó a soporte después de anotar el intento también sale en «Operaciones negadas». */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { TEMPORAL, darDeAlta, esperarError, estrenar } from './soporte/fin-del-alta.js';
import { soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();

interface Entrada {
  accion: string;
  detalle: { ruta?: string; estado?: number };
}

describe('el filtro de operaciones negadas', () => {
  it('incluye el resultado 403 y no el de una operación que sí se hizo', async () => {
    const { empresaId } = await darDeAlta(entorno, 'Negadas', 'duenanegadas');
    const soporte = await soporteEn(entorno, empresaId);
    const nuevo = { nombres: 'Otra', apellidos: 'Persona', contrasena: TEMPORAL, empresaIds: [empresaId] };
    expect((await soporte.post('/api/usuarios', nuevo)).estado).toBe(201);
    await estrenar(entorno, 'duenanegadas');
    const despues = await soporteEn(entorno, empresaId);
    esperarError(await despues.post('/api/usuarios', nuevo), 403, 'soporte_solo_recupera_al_propietario');

    const negadas = (await entorno.soporte.get('/api/plataforma/bitacora?tipo=rechazos')).cuerpo as Entrada[];

    const deUsuarios = negadas.filter((entrada) => entrada.detalle.ruta === '/api/usuarios');
    expect(deUsuarios.map((entrada) => [entrada.accion, entrada.detalle.estado])).toEqual([
      ['escritura_resultado', 403],
    ]);
  });
});
