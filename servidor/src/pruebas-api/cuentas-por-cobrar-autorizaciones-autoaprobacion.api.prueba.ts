import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  CONTRASENA_DE_PRUEBA,
  crearUsuarioConPermisos,
  darDeAltaCuenta,
  type CuentaDePrueba,
} from './soporte/escenarios.js';

const CAJAS = '/api/cuentas-por-cobrar/cajas';
const ACCESOS = `${CAJAS}/accesos`;
const AUTORIZACIONES = '/api/cuentas-por-cobrar/autorizaciones';
const HASH = 'd'.repeat(64);
const P = 'cuentas-por-cobrar';

const entorno = usarEntornoApi();
const sesion = async (cliente: ClienteApi) => (await cliente.get('/api/sesion')).cuerpo.usuario as { id: string };
const caja = (nombre: string) => ({ nombre, localidadId: null, bodegaId: null, activa: true });

describe('negocio de una sola persona y bloqueo de autoaprobación (VU-P8)', () => {
  let solo: CuentaDePrueba;
  let cajaId: string;
  let ayudanteId: string;
  let asignadorDeSolo: ClienteApi;

  const comoPropietarioSolo = (cambios: Record<string, unknown> = {}) =>
    solo.propietario.post(AUTORIZACIONES, {
      cajaId,
      accion: 'anular_venta',
      usuario: solo.usuario,
      contrasena: CONTRASENA_DE_PRUEBA,
      monto: null,
      hashDeOperacion: HASH,
      ...cambios,
    });

  beforeAll(async () => {
    solo = await darDeAltaCuenta(entorno, {
      conCaja: true,
      nombre: 'Negocio de uno',
      usuario: 'propietariosolo',
      modulos: ['terceros', 'cuentas-por-cobrar'],
    });
    cajaId = (await solo.propietario.post(CAJAS, caja('Caja única'))).cuerpo.id;
  });

  it('el único usuario con el permiso se autoaprueba y queda marcado', async () => {
    const respuesta = await comoPropietarioSolo();

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo.autoaprobada).toBe(true);
    const [fila] = await comoPropietario<{ autoaprobada: boolean }>(
      'select autoaprobada from cuentas_por_cobrar.autorizaciones_de_caja where id = $1',
      [respuesta.cuerpo.autorizacionId],
    );
    expect(fila!.autoaprobada).toBe(true);
  });

  it('con otra persona que puede anular en la caja, nadie anula lo suyo', async () => {
    const ayudante = await crearUsuarioConPermisos(entorno, solo, {
      nombres: 'Ayudante',
      apellidos: 'Solo',
      permisos: [`${P}.ventas.anular`, `${P}.cajas.ver`],
    });
    asignadorDeSolo = solo.propietario;
    ayudanteId = (await sesion(ayudante)).id;
    await asignadorDeSolo.put(`${ACCESOS}/${ayudanteId}`, { cajaIds: [cajaId] });

    const respuesta = await comoPropietarioSolo();

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('autoanulacion_no_permitida');
  });

  it('si se le quita el acceso a esa persona, durante 30 días nadie se autoaprueba', async () => {
    await asignadorDeSolo.put(`${ACCESOS}/${ayudanteId}`, { cajaIds: [] });

    const respuesta = await comoPropietarioSolo();

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('autoaprobacion_bloqueada');
  });

  it('pasados los 30 días, vuelve a poder autoaprobarse', async () => {
    await comoPropietario(
      `update core.auditoria set creado_en = now() - interval '31 days'
        where empresa_id = $1 and recurso = 'cuentas-por-cobrar.accesos-a-cajas' and accion = 'quitar'`,
      [solo.empresaId],
    );

    const respuesta = await comoPropietarioSolo();

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo.autoaprobada).toBe(true);
  });
});
