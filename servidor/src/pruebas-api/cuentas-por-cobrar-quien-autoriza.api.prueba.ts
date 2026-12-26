/** COBRO-SOLO: la ventana y el rechazo dicen si quien cobra está solo, quién más autoriza o hasta cuándo se bloquea. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  CONTRASENA_DE_PRUEBA,
  crearUsuarioConPermisos,
  darDeAltaCuenta,
  type CuentaDePrueba,
} from './soporte/escenarios.js';

const P = 'cuentas-por-cobrar';
const AUTORIZACIONES = `/api/${P}/autorizaciones`;
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let cajaId: string;
let oficina: ClienteApi;
let caporal: ClienteApi;

const quien = (cliente: ClienteApi = cuenta.propietario) =>
  cliente.get(`${AUTORIZACIONES}/quien?cajaId=${cajaId}&accion=cobro_directo_sobre_tope`);

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    conCaja: true,
    nombre: 'Finca de una dueña',
    usuario: 'duenaquienautoriza',
    modulos: ['terceros', 'cuentas-por-cobrar'],
  });
  cajaId = (await cuenta.propietario.get(`${AUTORIZACIONES}/caja`)).cuerpo.cajaId;
});

describe('quién puede autorizar un cobro sobre el tope', () => {
  it('sola: se dice, con el tope de la empresa', async () => {
    const respuesta = await quien();

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.caso).toBe('sola');
    expect(respuesta.cuerpo.texto).toContain('(Q 0.00). Usted es la única persona');
  });

  it('con otra persona: da su nombre, nunca su usuario, y el rechazo también', async () => {
    oficina = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Olga',
      apellidos: 'Oficina',
      permisos: [`${P}.cobros.directo`],
    });
    caporal = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Carlos',
      apellidos: 'Caporal',
      permisos: [`${P}.cajas.ver`],
    });
    const { cuerpo } = await quien();
    const rechazo = await cuenta.propietario.post(AUTORIZACIONES, {
      cajaId,
      accion: 'cobro_directo_sobre_tope',
      usuario: cuenta.usuario,
      contrasena: CONTRASENA_DE_PRUEBA,
      monto: '10.00',
      hashDeOperacion: 'e'.repeat(64),
    });

    expect(cuerpo.caso).toBe('otra');
    expect(cuerpo.texto).toContain('Pida a Olga Oficina');
    expect(rechazo.cuerpo.error.codigo).toBe('autoaprobacion_no_permitida');
    expect(rechazo.cuerpo.error.mensaje).toContain('su propio cobro, porque Olga Oficina');
  });

  it('a quien no puede cobrar no le salen nombres', async () => {
    const { cuerpo } = await quien(caporal);

    expect(cuerpo.texto).not.toContain('Olga');
  });

  it('tras quitarle el permiso a la otra, dice hasta qué fecha no puede', async () => {
    const id = (await oficina.get('/api/sesion')).cuerpo.usuario.id as string;
    const inactivada = await cuenta.propietario.patch(`/api/usuarios/${id}`, { activo: false });
    expect(inactivada.estado, JSON.stringify(inactivada.cuerpo)).toBeLessThan(300);

    const { cuerpo } = await quien();

    expect(cuerpo.caso).toBe('bloqueada');
    expect(cuerpo.texto).toMatch(/hasta el \d{2}\/\d{2}\/\d{4}/);
  });

  const idDeOlga = async () => {
    const { cuerpo } = await cuenta.propietario.get('/api/usuarios');
    return (cuerpo as { id: string; nombres: string }[]).find((usuario) => usuario.nombres === 'Olga')!.id;
  };

  it('al reactivarla con el permiso vuelve a autorizar ella', async () => {
    await cuenta.propietario.patch(`/api/usuarios/${await idDeOlga()}`, { activo: true });

    const { cuerpo } = await quien();

    expect(cuerpo.caso).toBe('otra');
    expect(cuerpo.texto).toContain('Olga Oficina');
  });

  it('quitarle el rol y luego inactivarla deja bloqueada a la única', async () => {
    const id = await idDeOlga();
    const quitado = await cuenta.propietario.put(`/api/usuarios/${id}/permisos`, { rolIds: [], permisos: [] });
    expect(quitado.estado, JSON.stringify(quitado.cuerpo)).toBeLessThan(300);
    await cuenta.propietario.patch(`/api/usuarios/${id}`, { activo: false });

    const { cuerpo } = await quien();

    expect(cuerpo.caso).toBe('bloqueada');
    expect(cuerpo.texto).toContain('se le quitó el acceso a otra persona');
  });

  it('no se pregunta por lo que siempre autoriza otra persona', async () => {
    const respuesta = await cuenta.propietario.get(
      `${AUTORIZACIONES}/quien?cajaId=${cajaId}&accion=devolver_saldo_directo`,
    );

    expect(respuesta.estado).toBe(400);
  });
});

describe('inactivar a quien nunca tuvo el permiso de autorizar', () => {
  it('no bloquea a la única persona que puede autorizar', async () => {
    const tienda = await darDeAltaCuenta(entorno, {
      conCaja: true,
      nombre: 'Tienda de un dueño',
      usuario: 'duenoconcajera',
      modulos: ['terceros', 'cuentas-por-cobrar'],
    });
    const caja = (await tienda.propietario.get(`${AUTORIZACIONES}/caja`)).cuerpo.cajaId as string;
    const cajera = await crearUsuarioConPermisos(entorno, tienda, {
      nombres: 'Carla',
      apellidos: 'Cajera',
      permisos: [`${P}.cajas.ver`],
    });
    const id = (await cajera.get('/api/sesion')).cuerpo.usuario.id as string;
    await tienda.propietario.patch(`/api/usuarios/${id}`, { activo: false });

    const { cuerpo } = await tienda.propietario.get(
      `${AUTORIZACIONES}/quien?cajaId=${caja}&accion=cobro_directo_sobre_tope`,
    );

    expect(cuerpo.caso).toBe('sola');
  });
});
