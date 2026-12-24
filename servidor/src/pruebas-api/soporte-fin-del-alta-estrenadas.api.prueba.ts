/** SOP-1c: la contraseña temporal que alguien estrenó antes de que terminara el alta tampoco sobrevive a ella. */
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  NUEVA,
  PROPIA,
  crearPorSoporte,
  darDeAlta,
  esperarError,
  estrenar,
  pedirAlta,
  terminadaEn,
} from './soporte/fin-del-alta.js';
import { soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();

describe('la contraseña que soporte estrena por un usuario antes de que termine el alta', () => {
  it('deja de servir al terminarla, y sus sesiones se cierran', async () => {
    const alta = await darDeAlta(entorno, 'Estrenada', 'duenaestrenada');
    const soporte = await soporteEn(entorno, alta.empresaId);
    const permisos = ['usuarios.ver', 'usuarios.crear', 'usuarios.editar'];
    const rol = await soporte.post('/api/roles', { nombre: 'Sin acceso total', permisos });
    const titere = await crearPorSoporte(entorno, alta, 'Titere');
    await soporte.put(`/api/usuarios/${titere.id}/permisos`, { rolIds: [rol.cuerpo.id], permisos: [] });
    const comoTitere = await estrenar(entorno, titere.usuario);
    expect((await comoTitere.get('/api/usuarios')).estado).toBe(200);
    expect(await terminadaEn(alta.cuentaId)).toBeNull();

    const propietario = await estrenar(entorno, 'duenaestrenada');

    expect((await comoTitere.get('/api/sesion')).estado).toBe(401);
    const otraVez = await entorno
      .nuevoCliente()
      .post('/api/autenticacion/iniciar-sesion', { usuario: titere.usuario, contrasena: PROPIA });
    expect(otraVez.estado).toBe(401);
    const [entrada] = await comoPropietario<{ anterior: Record<string, unknown> }>(
      'select anterior from core.auditoria where registro_id = $1 order by creado_en desc limit 1',
      [titere.id],
    );
    expect(entrada!.anterior).toMatchObject({ anuladaAlTerminarElAlta: true, porSiMismo: false });
    const nueva = await propietario.put(`/api/usuarios/${titere.id}/contrasena`, { contrasena: NUEVA });
    expect(nueva.estado, JSON.stringify(nueva.cuerpo)).toBe(204);
  });

  it('no la salva abriendo otra cuenta a su nombre: se rechaza', async () => {
    const alta = await darDeAlta(entorno, 'Compartida', 'duenacompartida');
    const empleada = await crearPorSoporte(entorno, alta, 'Endos');
    await estrenar(entorno, empleada.usuario);

    const rechazada = await pedirAlta(entorno, 'Propia de ella', empleada.usuario);

    esperarError(rechazada, 422, 'usuario_de_otra_empresa_sin_ser_propietario');
  });
});
