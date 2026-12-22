/**
 * PL-8d (`docs/modulos/diseno-planilla.md` §37.10 prueba 2): un usuario de la misma empresa sin la localidad del descuento
 * no ve el descuento ni sus abonos y recibe 404 al abonar o anular; y con Bancos activo el abono pide la
 * cuenta del depósito (`abono_sin_cuenta_de_deposito`, §37.4).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';
import { RUTA_DE_DESCUENTOS as RUTA, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { darDeAltaLaSegundaLocalidad, type EscenarioDeDosLocalidades } from './planilla-pagos-alcance.soporte.js';

const entorno = usarEntornoApi();
const CUERPO_DE_ABONO = { monto: '10.00', recibidoPor: 'Marta López', motivo: 'El trabajador devolvió el dinero' };
let cuenta: CuentaDePrueba;
let dos: EscenarioDeDosLocalidades;
let soloA: ClienteApi;
let sinElGrupo: ClienteApi;
let conBancos: CuentaDePrueba;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alcance de abonos',
    usuario: 'propietarioalcanceabonos',
    modulos: ['terceros', 'planilla'],
  });
  const escenario = await prepararPlanilla(cuenta);
  const otra = await prepararEscenario(cuenta);
  dos = await darDeAltaLaSegundaLocalidad(cuenta, { escenario, localidadB: otra.localidadId });
  soloA = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo',
    apellidos: 'Localidad A',
    permisos: [
      'planilla.planillas.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver',
      'planilla.descuentos.ver',
      'planilla.montos.ver',
      'planilla.anticipos.abonar',
    ],
  });
  const id = (await soloA.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await cuenta.propietario.put(`/api/empresas/localidades/accesos/${id}`, {
    localidadIds: [dos.localidadA],
  });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
  sinElGrupo = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'El grupo de pago',
    permisos: [
      'planilla.planillas.ver',
      'planilla.grupos-de-pago.ver',
      'empresas.localidades.ver-todas',
      'planilla.descuentos.ver',
      'planilla.montos.ver',
      'planilla.anticipos.abonar',
    ],
  });
  conBancos = await darDeAltaCuenta(entorno, {
    nombre: 'Abonos con Bancos',
    usuario: 'propietarioabonosbancos',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
});

const deudaEn = (trabajadorId: string) =>
  crearDescuento(
    cuenta.propietario,
    prestamoDe(dos.escenario, { trabajadorId, clase: 'deuda_con_el_patrono', cuota: '40.00', montoTotal: '100.00' }),
  );

describe('el alcance por localidad de los abonos', () => {
  it('quien no tiene la localidad del descuento no lo ve, no abona ni anula (404)', async () => {
    const ajeno = await deudaEn(dos.trabajadorB);
    const abono = await cuenta.propietario.post(`${RUTA}/${ajeno.id}/abonos`, CUERPO_DE_ABONO);
    expect(abono.estado, JSON.stringify(abono.cuerpo)).toBe(201);

    const lista = await soloA.get(RUTA);
    const ficha = await soloA.get(`${RUTA}/${ajeno.id}`);
    const abonos = await soloA.get(`${RUTA}/${ajeno.id}/abonos`);
    const abonar = await soloA.post(`${RUTA}/${ajeno.id}/abonos`, CUERPO_DE_ABONO);
    const anular = await soloA.post(`${RUTA}/${ajeno.id}/abonos/${abono.cuerpo.id}/anular`, {
      motivo: 'Se anotó dos veces',
    });

    expect((lista.cuerpo as Array<{ id: string }>).some((d) => d.id === ajeno.id)).toBe(false);
    expect([ficha.estado, abonos.estado, abonar.estado, anular.estado]).toEqual([404, 404, 404, 404]);
    const intacto = await cuenta.propietario.get(`${RUTA}/${ajeno.id}`);
    expect(intacto.cuerpo).toMatchObject({ estado: 'vigente', abonado: '10.00', saldo: '90.00' });
  });

  it('el mismo usuario sí abona en la localidad que tiene', async () => {
    const propio = await deudaEn(dos.trabajadorA);

    const abono = await soloA.post(`${RUTA}/${propio.id}/abonos`, CUERPO_DE_ABONO);

    expect(abono.estado, JSON.stringify(abono.cuerpo)).toBe(201);
  });
});

describe('el alcance por grupo de pago de los abonos', () => {
  it('quien ve todas las localidades pero no el grupo de pago no ve el descuento ni abona ni anula (404)', async () => {
    const ajeno = await deudaEn(dos.trabajadorA);
    const abono = await cuenta.propietario.post(`${RUTA}/${ajeno.id}/abonos`, CUERPO_DE_ABONO);
    expect(abono.estado, JSON.stringify(abono.cuerpo)).toBe(201);

    const lista = await sinElGrupo.get(RUTA);
    const respuestas = [
      await sinElGrupo.get(`${RUTA}/${ajeno.id}`),
      await sinElGrupo.get(`${RUTA}/${ajeno.id}/abonos`),
      await sinElGrupo.post(`${RUTA}/${ajeno.id}/abonos`, CUERPO_DE_ABONO),
      await sinElGrupo.post(`${RUTA}/${ajeno.id}/abonos/${abono.cuerpo.id}/anular`, { motivo: 'Se anotó dos veces' }),
    ];

    expect((lista.cuerpo as Array<{ id: string }>).some((d) => d.id === ajeno.id)).toBe(false);
    expect(respuestas.map((r) => r.estado)).toEqual([404, 404, 404, 404]);
    const intacto = await cuenta.propietario.get(`${RUTA}/${ajeno.id}`);
    expect(intacto.cuerpo).toMatchObject({ estado: 'vigente', abonado: '10.00' });
  });

  it('con el grupo asignado, el mismo usuario sí ve y abona', async () => {
    const id = (await sinElGrupo.get('/api/sesion')).cuerpo.usuario.id as string;
    const acceso = await cuenta.propietario.put(`/api/planilla/grupos-de-pago/accesos/${id}`, {
      grupoIds: [dos.escenario.grupoDePagoId],
    });
    expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
    const propio = await deudaEn(dos.trabajadorB);

    const abono = await sinElGrupo.post(`${RUTA}/${propio.id}/abonos`, CUERPO_DE_ABONO);

    expect(abono.estado, JSON.stringify(abono.cuerpo)).toBe(201);
  });
});

describe('abonar con Bancos activo', () => {
  it('pide la cuenta del depósito (abono_sin_cuenta_de_deposito) y no guarda nada', async () => {
    const escenario = await prepararPlanilla(conBancos);
    const deuda = await crearDescuento(
      conBancos.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00', montoTotal: '100.00' }),
    );

    const abono = await conBancos.propietario.post(`${RUTA}/${deuda.id}/abonos`, CUERPO_DE_ABONO);

    expect(abono.estado).toBe(400);
    expect(abono.cuerpo.error.codigo).toBe('abono_sin_cuenta_de_deposito');
    const lista = await conBancos.propietario.get(`${RUTA}/${deuda.id}/abonos`);
    expect(lista.cuerpo).toEqual([]);
  });
});
