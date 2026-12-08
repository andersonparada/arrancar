import { describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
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
const HASH = 'f'.repeat(64);

const entorno = usarEntornoApi();

/** Un negocio con su propietario y un ayudante que puede anular; los dos usan la caja directa. */
async function negocioConAyudante(nombre: string) {
  const cuenta = await darDeAltaCuenta(entorno, {
    conCaja: true,
    nombre,
    usuario: `propietario${nombre.toLowerCase()}`,
    modulos: ['terceros', 'cuentas-por-cobrar'],
  });
  const ayudante = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Ayudante',
    apellidos: nombre,
    permisos: [`${P}.ventas.anular`],
  });
  const ayudanteId = ((await ayudante.get('/api/sesion')).cuerpo.usuario as { id: string }).id;
  const cajas = (await cuenta.propietario.get(CAJAS)).cuerpo as Array<{ id: string; clase: string }>;
  const directa = cajas.find((caja) => caja.clase === 'directa')!;
  return { cuenta, ayudanteId, cajaId: directa.id };
}

type Negocio = Awaited<ReturnType<typeof negocioConAyudante>>;

const autoaprobar = ({ cuenta, cajaId }: Negocio) =>
  cuenta.propietario.post(AUTORIZACIONES, {
    cajaId,
    accion: 'anular_venta',
    usuario: cuenta.usuario,
    contrasena: CONTRASENA_DE_PRUEBA,
    monto: null,
    hashDeOperacion: HASH,
  });

async function exigirBloqueo(
  negocio: Negocio,
  quitar: (cuenta: CuentaDePrueba, ayudanteId: string) => Promise<ClienteApi | void>,
) {
  expect((await autoaprobar(negocio)).cuerpo.error.codigo).toBe('autoanulacion_no_permitida');

  await quitar(negocio.cuenta, negocio.ayudanteId);

  const respuesta = await autoaprobar(negocio);
  expect(respuesta.estado).toBe(422);
  expect(respuesta.cuerpo.error.codigo).toBe('autoaprobacion_bloqueada');
}

describe('bloqueo de 30 días de la autoaprobación al quitarle a otra persona lo que le permitía autorizar (VU-P8)', () => {
  it('inactivar al ayudante bloquea la autoaprobación, también en la caja directa', async () => {
    const negocio = await negocioConAyudante('Inactivar');

    await exigirBloqueo(negocio, async (cuenta, id) => {
      const cambio = await cuenta.propietario.patch(`/api/usuarios/${id}`, { activo: false });
      expect(cambio.estado).toBe(204);
    });
  });

  it('quitarle el rol al ayudante bloquea la autoaprobación', async () => {
    const negocio = await negocioConAyudante('Quitarrol');

    await exigirBloqueo(negocio, async (cuenta, id) => {
      const cambio = await cuenta.propietario.put(`/api/usuarios/${id}/permisos`, { rolIds: [], permisos: [] });
      expect(cambio.estado).toBe(204);
    });
  });

  it('quitar el permiso al rol del ayudante bloquea la autoaprobación', async () => {
    const negocio = await negocioConAyudante('Quitarpermiso');

    await exigirBloqueo(negocio, async (cuenta) => {
      const roles = (await cuenta.propietario.get('/api/roles')).cuerpo as Array<{ id: string; nombre: string }>;
      const rol = roles.find((r) => r.nombre.startsWith('Rol de Ayudante'))!;
      const cambio = await cuenta.propietario.put(`/api/roles/${rol.id}`, {
        nombre: rol.nombre,
        permisos: [`${P}.cajas.ver`],
      });
      expect(cambio.estado).toBe(204);
    });
  });
});
