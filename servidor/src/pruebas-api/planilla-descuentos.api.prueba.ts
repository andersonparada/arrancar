import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RUTA_DE_DESCUENTOS as RUTA, VOLUNTARIO } from './planilla-descuentos.soporte.js';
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
} from './planilla-planillas.soporte.js';
import { rastroDe } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let sinMontos: ClienteApi;
let sinEmbargos: ClienteApi;
let semanaActual = 0;

const PERMISOS_BASE = ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];
const DESCUENTOS = ['planilla.descuentos.ver', 'planilla.descuentos.crear', 'planilla.descuentos.editar'];

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Descuentos',
    usuario: 'propietariodescuentos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De descuentos',
    permisos: [...PERMISOS_BASE, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin montos',
    apellidos: 'De descuentos',
    permisos: [...PERMISOS_BASE, ...DESCUENTOS, 'planilla.embargos.ver'],
  });
  sinEmbargos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin embargos',
    apellidos: 'De descuentos',
    permisos: [...PERMISOS_BASE, ...DESCUENTOS, 'planilla.montos.ver'],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const prestamo = (cambios: Record<string, unknown> = {}) => ({
  trabajadorId: escenario.trabajadorId,
  clase: 'prestamo_de_tercero',
  forma: 'cuota',
  cuota: '10.00',
  montoTotal: '100.00',
  fechaDeInicio: '2026-03-02',
  ...VOLUNTARIO,
  ...cambios,
});

const embargo = (cambios: Record<string, unknown> = {}) => ({
  trabajadorId: escenario.trabajadorId,
  clase: 'embargo_comun',
  forma: 'cuota',
  cuota: '1000.00',
  fechaDeInicio: '2026-03-02',
  juzgado: 'Juzgado Primero de Familia',
  expediente: '01234-2026-00001',
  fechaDeNotificacion: '2026-02-20',
  enLaLiquidacion: 'no_alcanza',
  beneficiarioTerceroId: escenario.terceroId,
  ...cambios,
});

const crear = async (cuerpo: Record<string, unknown>, cliente: ClienteApi = cuenta.propietario) => {
  const respuesta = await cliente.post(RUTA, cuerpo);
  if (respuesta.estado !== 201) throw new Error(`Descuento: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
  return respuesta.cuerpo as { id: string; [campo: string]: unknown };
};

const MOTIVO = 'Se registró para la prueba';
const anular = (id: string) => cuenta.propietario.post(`${RUTA}/${id}/anular`, { motivo: MOTIVO });

async function planillaConDias(): Promise<string> {
  const periodo = semanaActual;
  semanaActual += 1;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, periodo);
  const lunes = new Date(Date.UTC(2026, 2, 2 + 7 * periodo));
  const novedades = [0, 1, 2, 3, 4].map((dia) =>
    novedadDeDias(escenario, new Date(lunes.getTime() + dia * 86_400_000).toISOString().slice(0, 10)),
  );
  const registro = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  if (registro.estado !== 201) throw new Error(`Novedades: ${registro.estado} ${JSON.stringify(registro.cuerpo)}`);
  return planilla.id;
}

const calcular = (planillaId: string) => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
const aprobar = (planillaId: string) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada',
  });
const recibosDe = async (planillaId: string) =>
  (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo as Array<{
    neto: string;
    devengado: string;
    avisos: Array<{ codigo: string }>;
    lineas: Array<{
      codigo: string;
      monto: string;
      pendienteNoDescontado: string;
      descuentoProgramadoId: string | null;
    }>;
  }>;

describe('registrar descuentos programados', () => {
  it('crea un préstamo con su concepto de sistema, deja el saldo y el rastro', async () => {
    const creado = await crear(prestamo());

    expect(creado).toMatchObject({ estado: 'vigente', cuota: '10.00', montoTotal: '100.00', saldo: '100.00' });
    expect(creado).toMatchObject({ descontado: '0.00', clase: 'prestamo_de_tercero' });
    const rastro = await rastroDe('planilla.descuentos', creado.id);
    expect(rastro.map((fila) => fila.accion)).toContain('crear');
    await anular(creado.id);
  });

  it('un préstamo sin la autorización escrita del trabajador se rechaza', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, prestamo({ autorizacionEscrita: false }));

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('descuento_sin_autorizacion');
  });

  it('un embargo exige juzgado y expediente', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, embargo({ juzgado: null }));

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('descuento_invalido');
  });

  it('un embargo nuevo exige beneficiario, también al editarlo; un préstamo no (CT arts. 96 y 97)', async () => {
    const nuevo = await cuenta.propietario.post(RUTA, embargo({ beneficiarioTerceroId: null }));
    const creado = await crear(embargo());
    const editado = await cuenta.propietario.put(`${RUTA}/${creado.id}`, embargo({ beneficiarioTerceroId: null }));

    expect([nuevo.cuerpo.error.codigo, editado.cuerpo.error.codigo]).toEqual(Array(2).fill('embargo_sin_beneficiario'));
    const sinBeneficiario = await cuenta.propietario.post(RUTA, prestamo());
    expect(sinBeneficiario.estado).toBe(201);
    await Promise.all([anular(creado.id), anular(sinBeneficiario.cuerpo.id)]);
  });

  it('el concepto debe ser de descuento y de la misma clase', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, prestamo({ conceptoId: escenario.conceptos.jornal }));

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('concepto_no_sirve_para_el_descuento');
  });

  it('una persona sin relación laboral en la fecha no puede tener descuentos', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, prestamo({ fechaDeInicio: '2020-01-01' }));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('trabajador_sin_condicion_para_el_descuento');
  });

  it('no se cambia la persona ni la clase al editar, pero sí lo demás', async () => {
    const creado = await crear(prestamo());

    const clase = await cuenta.propietario.put(`${RUTA}/${creado.id}`, prestamo({ clase: 'cuota_sindical' }));
    const editado = await cuenta.propietario.put(`${RUTA}/${creado.id}`, prestamo({ cuota: '25.00' }));

    expect(clase.estado).toBe(400);
    expect(editado.estado).toBe(200);
    expect(editado.cuerpo).toMatchObject({ cuota: '25.00' });
    expect((await rastroDe('planilla.descuentos', creado.id)).map((fila) => fila.accion)).toContain('corregir');
    await anular(creado.id);
  });
});

describe('quién ve qué', () => {
  it('sin ver montos el dinero sale en blanco', async () => {
    const creado = await crear(prestamo());

    const lista = await sinMontos.get(RUTA);
    const ficha = await sinMontos.get(`${RUTA}/${creado.id}`);

    expect(ficha.estado).toBe(200);
    expect(ficha.cuerpo).toMatchObject({ cuota: null, montoTotal: null, descontado: null, saldo: null });
    expect(lista.cuerpo.find((d: { id: string }) => d.id === creado.id)).toMatchObject({ cuota: null });
    const escribir = await sinMontos.post(RUTA, prestamo());
    expect(escribir.cuerpo.error.codigo).toBe('montos_sin_permiso');
    await anular(creado.id);
  });

  it('sin ver embargos, estos no se listan ni se obtienen ni se registran', async () => {
    const creado = await crear(embargo());

    const lista = await sinEmbargos.get(RUTA);
    const ficha = await sinEmbargos.get(`${RUTA}/${creado.id}`);
    const escribir = await sinEmbargos.post(RUTA, embargo());
    const conPermiso = await sinMontos.get(RUTA);

    expect(lista.cuerpo.some((d: { id: string }) => d.id === creado.id)).toBe(false);
    expect(ficha.estado).toBe(404);
    expect(escribir.estado).toBe(400);
    expect(escribir.cuerpo.error.codigo).toBe('embargos_sin_permiso');
    expect(conPermiso.cuerpo.some((d: { id: string }) => d.id === creado.id)).toBe(true);
    await anular(creado.id);
  });
});

describe('descontar en la planilla', () => {
  it('un embargo no pasa de su límite y deja lo demás pendiente con su aviso', async () => {
    const creado = await crear(embargo());
    const planillaId = await planillaConDias();

    await calcular(planillaId);
    const [recibo] = await recibosDe(planillaId);

    const linea = recibo!.lineas.find((l) => l.descuentoProgramadoId === creado.id)!;
    expect(linea.codigo).toBe('EMB_JUDICIAL');
    expect(Number(linea.monto)).toBeGreaterThan(0);
    expect(Number(linea.monto)).toBeLessThanOrEqual(Number(recibo!.devengado) * 0.35);
    expect(Number(linea.pendienteNoDescontado)).toBeGreaterThan(0);
    expect(recibo!.avisos.map((a) => a.codigo)).toContain('embargo_excede_limite');
    expect(Number(recibo!.neto)).toBeGreaterThan(0);
    await anular(creado.id);
  });

  it('al aprobar, el descuento cubierto se termina y al anular la planilla vuelve a vigente', async () => {
    const creado = await crear(prestamo({ cuota: '40.00', montoTotal: '40.00' }));
    const planillaId = await planillaConDias();
    await calcular(planillaId);

    const aprobada = await aprobar(planillaId);
    const terminado = await cuenta.propietario.get(`${RUTA}/${creado.id}`);
    const edicion = await cuenta.propietario.put(`${RUTA}/${creado.id}`, prestamo({ cuota: '5.00' }));
    const anulada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: 'Se calculó mal' });
    const vigente = await cuenta.propietario.get(`${RUTA}/${creado.id}`);

    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect(terminado.cuerpo).toMatchObject({ estado: 'terminado', descontado: '40.00', saldo: '0.00' });
    expect(edicion.cuerpo.error.codigo).toBe('descuento_con_aplicaciones');
    expect(anulada.estado).toBe(200);
    expect(vigente.cuerpo).toMatchObject({ estado: 'vigente', descontado: '0.00', saldo: '40.00' });
    expect((await rastroDe('planilla.descuentos', creado.id)).map((fila) => fila.accion)).toEqual(
      expect.arrayContaining(['cerrar', 'reabrir']),
    );
    await anular(creado.id);
  });

  it('un descuento ya aplicado no se edita ni se anula (ni por la base), solo se termina', async () => {
    const creado = await crear(prestamo({ cuota: '10.00', montoTotal: '500.00' }));
    const planillaId = await planillaConDias();
    await calcular(planillaId);
    await aprobar(planillaId);

    const edicion = await cuenta.propietario.put(`${RUTA}/${creado.id}`, prestamo({ cuota: '5.00' }));
    const anulacion = await anular(creado.id);
    // El disparador lee la empresa de la sesión: se fija en la misma sentencia, antes de que corra el update.
    const directo = () =>
      comoPropietario(
        `with sesion as (select set_config('app.empresa_id', $2, true))
       update planilla.descuentos_programados set cuota = 1
        where id = $1 and exists (select 1 from sesion)`,
        [creado.id, cuenta.empresaId],
      );
    const terminado = await cuenta.propietario.post(`${RUTA}/${creado.id}/terminar`, {
      motivo: 'El trabajador pagó el resto',
    });

    expect(edicion.cuerpo.error.codigo).toBe('descuento_con_aplicaciones');
    expect(anulacion.cuerpo.error.codigo).toBe('descuento_con_aplicaciones');
    await expect(directo()).rejects.toThrow(/descuento_con_aplicaciones/);
    expect(terminado.estado).toBe(200);
    expect(terminado.cuerpo).toMatchObject({ estado: 'terminado', descontado: '10.00', saldo: '490.00' });
    await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: 'Fin de la prueba' });
  });
});
