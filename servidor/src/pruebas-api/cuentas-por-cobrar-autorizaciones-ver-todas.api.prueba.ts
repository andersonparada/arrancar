import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  CONTRASENA_DE_PRUEBA,
  crearUsuarioConPermisos,
  darDeAltaCuenta,
  type CuentaDePrueba,
} from './soporte/escenarios.js';

const CAJAS = '/api/cuentas-por-cobrar/cajas';
const AUTORIZACIONES = '/api/cuentas-por-cobrar/autorizaciones';
const P = 'cuentas-por-cobrar';

const entorno = usarEntornoApi();

describe('quitar «ver todas las cajas» cuenta como perder acceso (VU-P8)', () => {
  let cuenta: CuentaDePrueba;
  let cajaId: string;
  let rolDeSupervisora: string;

  const autoanular = () =>
    cuenta.propietario.post(AUTORIZACIONES, {
      cajaId,
      accion: 'anular_venta',
      usuario: cuenta.usuario,
      contrasena: CONTRASENA_DE_PRUEBA,
      monto: null,
      hashDeOperacion: 'e'.repeat(64),
    });

  beforeAll(async () => {
    cuenta = await darDeAltaCuenta(entorno, {
      conCaja: true,
      nombre: 'Negocio con supervisora',
      usuario: 'propietariosup',
      modulos: ['terceros', 'cuentas-por-cobrar'],
    });
    const nueva = { nombre: 'Caja única', localidadId: null, bodegaId: null, activa: true };
    cajaId = (await cuenta.propietario.post(CAJAS, nueva)).cuerpo.id;
    await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Supervisora',
      apellidos: 'Sin Caja',
      permisos: [`${P}.ventas.anular`, `${P}.cajas.ver`, `${P}.cajas.ver-todas`],
    });
    const roles = await cuenta.propietario.get('/api/roles');
    rolDeSupervisora = roles.cuerpo.find((rol: { nombre: string }) => rol.nombre === 'Rol de Supervisora').id;
  });

  it('con otra persona que ve todas las cajas y puede anular, nadie anula lo suyo', async () => {
    const respuesta = await autoanular();

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('autoanulacion_no_permitida');
  });

  it('si a esa persona solo se le quita «ver todas», durante 30 días nadie se autoaprueba', async () => {
    const cambiado = await cuenta.propietario.put(`/api/roles/${rolDeSupervisora}`, {
      nombre: 'Rol de Supervisora',
      permisos: [`${P}.ventas.anular`, `${P}.cajas.ver`],
    });
    expect(cambiado.estado).toBe(204);

    const respuesta = await autoanular();

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('autoaprobacion_bloqueada');
  });
});
