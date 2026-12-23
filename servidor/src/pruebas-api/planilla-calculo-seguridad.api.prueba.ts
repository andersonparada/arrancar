import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
  apagarElComplemento,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';

/**
 * Seguridad de calcular y aprobar: quien calcula debe ver a todas las personas del período (§10.1), quien tocó el salario
 * o la cuenta no aprueba aunque otra persona haya editado después (S1), las planillas de otra empresa no existen y quien no
 * ve montos no los recibe ni en los recibos.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const PERMISOS_BASE = ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];

/** La provisión fiscal de la indemnización no viene en la semilla (§18): soporte la carga cuando el contador la confirma. */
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
    nombre: 'Seguridad del cálculo',
    usuario: 'propietarioseguridadcalculo',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  await apagarElComplemento(entorno, cuenta);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const calcular = (planillaId: string, cliente: ClienteApi = cuenta.propietario) =>
  cliente.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

async function usuarioDe(nombres: string, permisos: string[]): Promise<{ cliente: ClienteApi; id: string }> {
  const cliente = await crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'De seguridad', permisos });
  return { cliente, id: (await cliente.get('/api/sesion')).cuerpo.usuario.id as string };
}

describe('calcular exige ver a todas las personas del período', () => {
  it('quien no ve una de las localidades del grupo no calcula, aunque sea el primer cálculo', async () => {
    const propio = await prepararEscenario(cuenta);
    const [conAcceso, sinAcceso] = [propio, escenario];
    for (const localidadId of [conAcceso.localidadId, sinAcceso.localidadId]) {
      const alta = altaDeTrabajador(
        { ...propio, terceroId: await nuevaPersona(cuenta) },
        { condicion: { localidadId } },
      );
      expect((await cuenta.propietario.post('/api/planilla/trabajadores', alta)).estado).toBe(201);
    }
    const planilla = await crearPlanillaDeLaSemana(cuenta, { ...escenario, grupoDePagoId: propio.grupoDePagoId }, 0);
    const parcial = await usuarioDe('Parcial', [
      ...PERMISOS_BASE.slice(0, 2),
      'empresas.localidades.ver',
      'planilla.montos.ver',
      'planilla.planillas.calcular',
    ]);
    await cuenta.propietario.put(`/api/empresas/localidades/accesos/${parcial.id}`, {
      localidadIds: [conAcceso.localidadId],
    });

    const sinVerTodo = await calcular(planilla.id, parcial.cliente);
    const dueno = await calcular(planilla.id);

    expect(sinVerTodo.estado).toBe(422);
    expect(sinVerTodo.cuerpo.error.codigo).toBe('planilla_fuera_de_alcance');
    expect(dueno.cuerpo.error.codigo).toBe('planilla_sin_recibos');
  });
});

describe('segregación de funciones (S1)', () => {
  it('quien subió el salario no aprueba aunque otra persona editó la misma condición después', async () => {
    const propio = await prepararEscenario(cuenta);
    const alta = await cuenta.propietario.post(
      '/api/planilla/trabajadores',
      altaDeTrabajador({ ...propio, terceroId: await nuevaPersona(cuenta) }),
    );
    const { trabajador, condiciones } = alta.cuerpo;
    const permisos = [
      ...PERMISOS_BASE,
      'planilla.montos.ver',
      'planilla.trabajadores.ver',
      'planilla.trabajadores.editar',
    ];
    const primero = await usuarioDe('Primero', [...permisos, 'planilla.planillas.aprobar']);
    const segundo = await usuarioDe('Segundo', permisos);
    const corregir = (cliente: ClienteApi, salarioBase: string) =>
      cliente.put(`/api/planilla/condiciones/${condiciones[0].id}`, {
        puestoId: propio.puestoId,
        grupoDePagoId: propio.grupoDePagoId,
        localidadId: propio.localidadId,
        ajustes: { salarioBase },
      });
    expect((await corregir(primero.cliente, '120')).estado).toBe(200);
    expect((await corregir(segundo.cliente, '125')).estado).toBe(200);
    const aprobador = await usuarioDe('Ajeno', [...PERMISOS_BASE, 'planilla.montos.ver', 'planilla.planillas.aprobar']);
    const planilla = await crearPlanillaDeLaSemana(cuenta, { ...escenario, grupoDePagoId: propio.grupoDePagoId }, 0);
    const dias = [0, 1, 2, 3, 4].map((i) =>
      novedadDeDias(
        { ...escenario, trabajadorId: trabajador.id },
        new Date(Date.UTC(2026, 2, 2 + i)).toISOString().slice(0, 10),
      ),
    );
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades: dias });
    expect((await calcular(planilla.id)).estado).toBe(200);

    const delPrimero = await primero.cliente.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
    const delSegundo = await segundo.cliente.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
    const ajeno = await aprobador.cliente.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);

    expect(delPrimero.cuerpo.error?.codigo).toBe('interviniente_no_puede_aprobar');
    expect(delSegundo.estado).toBe(403);
    expect(ajeno.estado, JSON.stringify(ajeno.cuerpo)).toBe(200);
  });
});

describe('otra empresa y quien no ve montos', () => {
  it('las rutas de calcular, aprobar, anular y complementaria no encuentran la planilla de otra empresa', async () => {
    const otra = await darDeAltaCuenta(entorno, {
      nombre: 'Otra empresa',
      usuario: 'propietariootraempresacalculo',
      modulos: ['terceros', 'planilla'],
    });
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 20);
    const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;

    const respuestas = [
      await otra.propietario.post(`${ruta}/calcular`, {}),
      await otra.propietario.post(`${ruta}/aprobar`, MOTIVO),
      await otra.propietario.post(`${ruta}/anular`, { motivo: 'No es suya' }),
      await otra.propietario.post(`${ruta}/complementaria`, {}),
      await otra.propietario.get(`${ruta}/recibos`),
      await otra.propietario.get(`${ruta}/cambios-desde-la-ultima`),
    ];

    expect(respuestas.map((r) => r.estado)).toEqual([404, 404, 404, 404, 404, 404]);
  });

  it('GET /recibos de una planilla calculada no trae ningún monto a quien no ve montos', async () => {
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 3);
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
      novedades: [novedadDeDias(escenario, '2026-03-23')],
    });
    await calcular(planilla.id);
    const conMontos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planilla.id}/recibos`)).cuerpo[0];
    const lector = await usuarioDe('Lector', ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos']);

    const respuesta = await lector.cliente.get(`${RUTA_DE_PLANILLAS}/${planilla.id}/recibos`);

    expect(conMontos.devengado).toBe('138.05');
    expect(respuesta.estado).toBe(200);
    expect(JSON.stringify(respuesta.cuerpo)).not.toMatch(/138\.05|devengado|neto/);
  });
});
