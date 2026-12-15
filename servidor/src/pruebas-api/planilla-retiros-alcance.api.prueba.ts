import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_RETIROS, fijarTopeDeRetiros } from './planilla-pagos.soporte.js';
import {
  darDeAltaLaSegundaLocalidad,
  planillaDeDosLocalidades,
  type EscenarioDeDosLocalidades,
} from './planilla-pagos-alcance.soporte.js';

/**
 * PL-9, revisión: el custodio debe poder marcar todo lo que se le reparte (si no, el retiro nunca se liquida) y las cifras
 * de un retiro que reparte recibos de localidades ajenas no las ve quien solo tiene una.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let dos: EscenarioDeDosLocalidades;
let aprobador: ClienteApi;
let parcial: ClienteApi;
let custodioDeA: string;
let custodioDeAyB: string;
let semana = 0;

const PERMISOS_PARCIALES = [
  ...PERMISOS_DE_PAGOS.filter((permiso) => permiso !== 'empresas.localidades.ver-todas'),
  'empresas.localidades.ver',
  'planilla.pagos.ver',
];

async function usuarioConLocalidades(datos: { nombres: string; permisos: string[]; localidades: string[] }) {
  const { nombres, permisos, localidades } = datos;
  const cliente = await crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'De retiros', permisos });
  const id = (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await cuenta.propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: localidades });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
  return { cliente, id };
}

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alcance de retiros',
    usuario: 'propietarioalcanceretiros',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  const escenario = await prepararPlanilla(cuenta);
  const otra = await prepararEscenario(cuenta);
  dos = await darDeAltaLaSegundaLocalidad(cuenta, { escenario, localidadB: otra.localidadId });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobadora',
    apellidos: 'De retiros',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  const conPagar = [...PERMISOS_PARCIALES, 'planilla.pagos.pagar'];
  custodioDeA = (
    await usuarioConLocalidades({ nombres: 'CustodioA', permisos: conPagar, localidades: [dos.localidadA] })
  ).id;
  custodioDeAyB = (
    await usuarioConLocalidades({
      nombres: 'CustodioAB',
      permisos: conPagar,
      localidades: [dos.localidadA, dos.localidadB],
    })
  ).id;
  parcial = (
    await usuarioConLocalidades({
      nombres: 'ParcialDeRetiros',
      permisos: [...PERMISOS_PARCIALES, 'planilla.montos.ver'],
      localidades: [dos.localidadA],
    })
  ).cliente;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const nuevaPlanilla = () => planillaDeDosLocalidades(cuenta, { dos, semana: semana++, aprobador });

async function abrirRetiro(custodioUsuarioId: string) {
  const { chequeraId } = await cuentaConChequera(cuenta.propietario, `Alcance ${semana}-${Math.random()}`, '50000.00');
  return cuenta.propietario.post(RUTA_DE_RETIROS, { forma: 'cheque', chequeraId, monto: '3000.00', custodioUsuarioId });
}

const repartir = (retiroId: string, reciboIds: string[]) =>
  cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiroId}/repartir`, { reciboIds });

describe('el custodio debe poder marcar lo que se le reparte', () => {
  it('no se reparte a un custodio que no ve todos los recibos y nada cambia; con los que ve, sí', async () => {
    const { reciboA, reciboB } = await nuevaPlanilla();
    const retiro = await abrirRetiro(custodioDeA);
    expect(retiro.estado, JSON.stringify(retiro.cuerpo)).toBe(201);

    const ajeno = await repartir(retiro.cuerpo.id, [reciboA, reciboB]);
    const intacto = await cuenta.propietario.get(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}`);
    const propio = await repartir(retiro.cuerpo.id, [reciboA]);

    expect(ajeno.estado).toBe(422);
    expect(ajeno.cuerpo.error.codigo).toBe('custodio_sin_alcance');
    expect(intacto.cuerpo).toMatchObject({ estado: 'abierto', repartido: '0.00', disponible: '3000.00' });
    expect(propio.estado, JSON.stringify(propio.cuerpo)).toBe(201);
  });

  it('no se abre un retiro con un custodio que no puede pagar', async () => {
    const sinPagar = await usuarioConLocalidades({
      nombres: 'SinPagar',
      permisos: PERMISOS_PARCIALES,
      localidades: [dos.localidadA],
    });

    const respuesta = await abrirRetiro(sinPagar.id);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('custodio_sin_alcance');
  });
});

describe('las cifras de un retiro con recibos de localidades ajenas', () => {
  it('quien solo ve una localidad no ve lo repartido ni lo disponible, en la ficha ni en la lista', async () => {
    const { reciboA, reciboB } = await nuevaPlanilla();
    const retiro = await abrirRetiro(custodioDeAyB);
    await repartir(retiro.cuerpo.id, [reciboA, reciboB]);

    const ficha = await parcial.get(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}`);
    const lista = await parcial.get(RUTA_DE_RETIROS);
    const completa = await cuenta.propietario.get(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}`);

    const enLista = lista.cuerpo.find((fila: { id: string }) => fila.id === retiro.cuerpo.id);
    for (const visto of [ficha.cuerpo, enLista]) {
      expect(visto).toMatchObject({
        monto: '3000.00',
        repartido: null,
        disponible: null,
        sobrante: null,
        faltante: null,
      });
    }
    expect(Number(completa.cuerpo.repartido)).toBeGreaterThan(0);
  });

  it('con todo a su alcance sí ve lo repartido', async () => {
    const { reciboA } = await nuevaPlanilla();
    const retiro = await abrirRetiro(custodioDeAyB);
    await repartir(retiro.cuerpo.id, [reciboA]);

    const ficha = await parcial.get(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}`);

    expect(Number(ficha.cuerpo.repartido)).toBeGreaterThan(0);
    expect(Number(ficha.cuerpo.disponible)).toBeLessThan(3000);
  });
});
