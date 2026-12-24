/** SOP-1c: a quién se le puede abrir otra cuenta, y la cuenta donde el fin del alta no pudo llegar. */
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  PROPIA,
  TEMPORAL,
  crearPorSoporte,
  darDeAlta,
  entrar,
  esperarError,
  estrenar,
  pedirAlta,
  terminadaEn,
} from './soporte/fin-del-alta.js';

const entorno = usarEntornoApi();

describe('abrirle una cuenta a alguien que ya existe', () => {
  it('se rechaza si en otra es empleado, y pasa si es el propietario de un alta todavía abierta', async () => {
    const alta = await darDeAlta(entorno, 'Primera abierta', 'duenaabierta');
    const empleada = await crearPorSoporte(entorno, alta, 'Empleada');

    const rechazada = await pedirAlta(entorno, 'De la empleada', empleada.usuario);

    esperarError(rechazada, 422, 'usuario_de_otra_empresa_sin_ser_propietario');
    expect((await pedirAlta(entorno, 'Segunda el mismo día', 'duenaabierta')).estado).toBe(201);
  });
});

describe('el usuario de soporte', () => {
  it('no se puede poner como propietario de una cuenta', async () => {
    const [soporte] = await comoPropietario<{ usuario: string }>(
      'select usuario from core.usuarios where es_superacceso limit 1',
      [],
    );

    const rechazada = await pedirAlta(entorno, 'De soporte', soporte!.usuario);

    esperarError(rechazada, 422, 'soporte_no_es_propietario');
  });
});

describe('dos cuentas abiertas el mismo día', () => {
  it('el cambio de contraseña termina las dos, con su aviso en cada una', async () => {
    const una = await darDeAlta(entorno, 'Mañana', 'duenamanana');
    const otra = await darDeAlta(entorno, 'Tarde', 'duenamanana');

    const duena = await entrar(entorno, 'duenamanana', TEMPORAL);
    // Con dos empresas hay que elegir una: el cambio se hace dentro de ella.
    await duena.put('/api/sesion/empresa-activa', { empresaId: una.empresaId });
    const cambio = await duena.put('/api/sesion/contrasena', { contrasena: PROPIA, contrasenaActual: TEMPORAL });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);

    expect(await terminadaEn(una.cuentaId)).not.toBeNull();
    expect(await terminadaEn(otra.cuentaId)).not.toBeNull();
    const avisos = await comoPropietario<{ cuenta_id: string }>(
      'select cuenta_id from core.avisos_de_la_cuenta where usuario_id = $1',
      [una.propietarioId],
    );
    expect(avisos.map((aviso) => aviso.cuenta_id).sort()).toEqual([una.cuentaId, otra.cuentaId].sort());
  });
});

describe('la cuenta inactiva al cambiar su contraseña el propietario', () => {
  it('queda con el alta abierta y le pide el cambio al entrar cuando la reactivan', async () => {
    const primera = await darDeAlta(entorno, 'Activa', 'duenaapagada');
    const segunda = await darDeAlta(entorno, 'Apagada', 'duenaapagada');
    const apagar = (activa: boolean) =>
      entorno.soporte.patch(`/api/plataforma/cuentas/${segunda.cuentaId}`, { activa });
    expect((await apagar(false)).estado).toBeLessThan(300);

    await estrenar(entorno, 'duenaapagada');

    expect(await terminadaEn(primera.cuentaId)).not.toBeNull();
    expect(await terminadaEn(segunda.cuentaId)).toBeNull();
    expect((await apagar(true)).estado).toBeLessThan(300);
    const duena = await entrar(entorno, 'duenaapagada', PROPIA);
    const resumen = await duena.put('/api/sesion/empresa-activa', { empresaId: segunda.empresaId });
    expect(resumen.cuerpo.usuario).toMatchObject({ debeCambiarContrasena: true, contrasenaPendienteSoloAqui: true });
    expect(resumen.cuerpo.usuario).not.toHaveProperty('cuentasPorEstrenar');
    esperarError(await duena.get('/api/usuarios'), 403, 'debe_cambiar_la_contrasena');
    const cambio = await duena.put('/api/sesion/contrasena', { contrasena: TEMPORAL, contrasenaActual: PROPIA });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
    expect(await terminadaEn(segunda.cuentaId)).not.toBeNull();
  });
});
