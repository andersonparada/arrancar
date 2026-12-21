import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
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

const entorno = usarEntornoApi();
let propia: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let limitado: ClienteApi;
let finiquitoId: string;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba finiquito seguridad';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;
const CLAVE_HABILITADO = '/api/configuracion/planilla.finiquito.habilitado';
const sesion = (cuenta: CuentaDePrueba) => ({ cuentaId: cuenta.cuentaId, empresaId: cuenta.empresaId });

const crearFiniquito = (cliente: ClienteApi = propia.propietario) =>
  cliente.post(`${RUTA_DE_PLANILLAS}/finiquito`, { grupoDePagoId: escenario.grupoDePagoId, desde: FIN, hasta: FIN });

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  propia = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito seguridad',
    usuario: 'propietariofiniquitoseguridad',
    modulos: ['terceros', 'planilla'],
  });
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito seguridad ajena',
    usuario: 'propietariofiniquitoajena',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(propia);
  aprobador = await crearUsuarioConPermisos(entorno, propia, {
    nombres: 'Aprobador',
    apellidos: 'De seguridad',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  limitado = await crearUsuarioConPermisos(entorno, propia, {
    nombres: 'Limitado',
    apellidos: 'De seguridad',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.calcular',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
    ],
  });
  await propia.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    confirmoRenunciaEscritaYVoluntaria: true,
    fechaDeFin: FIN,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  const ordinaria = await crearPlanillaDeLaSemana(propia, escenario, 0);
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
  await propia.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria.id}/novedades`, {
    novedades: fechas.map((fecha) => novedadDeDias(escenario, fecha)),
  });
  await propia.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${ordinaria.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  finiquitoId = (await crearFiniquito()).cuerpo.id;
});

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

describe('el finiquito apagado por configuración', () => {
  it('no se crea ni se calcula con planilla.finiquito.habilitado en falso', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: propia.empresaId });
    const fijada = await entorno.soporte.put(CLAVE_HABILITADO, { nivel: 'empresa', valor: false, motivo: 'Prueba' });
    expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(204);

    const crear = await crearFiniquito();
    const calcular = await propia.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/calcular`, {});
    await entorno.soporte.delete(`${CLAVE_HABILITADO}?nivel=empresa&motivo=Prueba`);

    expect(crear.estado).toBe(422);
    expect(crear.cuerpo.error.codigo).toBe('finiquito_deshabilitado');
    expect(calcular.estado).toBe(422);
    expect(calcular.cuerpo.error.codigo).toBe('finiquito_deshabilitado');
  });
});

describe('calcular un finiquito sin ver a todos los que terminaron', () => {
  it('quien ve la planilla pero no la localidad de quien terminó no la calcula', async () => {
    const respuesta = await limitado.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/calcular`, {});

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('planilla_fuera_de_alcance');
  });

  it('con todos los grupos y localidades a la vista sí se calcula', async () => {
    const calculada = await propia.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/calcular`, {});

    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  });
});

describe('las funciones security definer del finiquito no cruzan empresas ni cuentas', () => {
  const llamar = <T extends object>(cuenta: CuentaDePrueba, sql: string, parametros: unknown[]) =>
    comoAplicacion<T>(sesion(cuenta), { sql, parametros });
  const cruzada = () => ({ cuentaId: ajena.cuentaId, empresaId: propia.empresaId });

  it.each([
    'planilla.relaciones_por_liquidar(uuid, date, date, uuid)',
    'planilla.historial_para_finiquito(uuid, uuid[])',
    'planilla.prestaciones_para_finiquito(uuid, uuid[])',
    'planilla.pendientes_para_finiquito(uuid, uuid, uuid[], date[])',
  ])('%s solo la ejecuta la aplicación', async (funcion) => {
    const [permisos] = await comoPropietario<{ publico: boolean; aplicacion: boolean }>(
      `select has_function_privilege('public', '${funcion}', 'execute') as publico,
              has_function_privilege('arrancar_app', '${funcion}', 'execute') as aplicacion`,
      [],
    );

    expect(permisos).toEqual({ publico: false, aplicacion: true });
  });

  it('relaciones_por_liquidar cuenta las de la empresa y ninguna de otra', async () => {
    const sql = 'select planilla.relaciones_por_liquidar($1::uuid, $2::date, $3::date, $4::uuid)::text as total';
    const parametros = [escenario.grupoDePagoId, FIN, FIN, finiquitoId];

    const propias = await llamar<{ total: string }>(propia, sql, parametros);
    const ajenas = await llamar<{ total: string }>(ajena, sql, parametros);

    expect(propias[0]!.total).toBe('1');
    expect(ajenas[0]!.total).toBe('0');
  });

  it('historial_para_finiquito trae los recibos de la empresa y ninguno de otra', async () => {
    const sql = 'select count(*)::text as total from planilla.historial_para_finiquito($1::uuid, array[$2::uuid])';
    const parametros = [finiquitoId, escenario.trabajadorId];

    expect((await llamar<{ total: string }>(propia, sql, parametros))[0]!.total).toBe('1');
    expect((await llamar<{ total: string }>(ajena, sql, parametros))[0]!.total).toBe('0');
  });

  it('prestaciones_para_finiquito no trae nada de otra empresa', async () => {
    const sql = 'select count(*)::text as total from planilla.prestaciones_para_finiquito($1::uuid, array[$2::uuid])';
    const parametros = [finiquitoId, escenario.trabajadorId];

    const propias = await llamar<{ total: string }>(propia, sql, parametros);
    const ajenas = await llamar<{ total: string }>(ajena, sql, parametros);

    expect(Number(propias[0]!.total)).toBeGreaterThan(0);
    expect(ajenas[0]!.total).toBe('0');
  });

  it('pendientes_para_finiquito ve la ordinaria aprobada de la empresa y no la de otra', async () => {
    const sql = `select ordinaria_sin_aprobar as sin, novedades_pendientes::text as novedades
      from planilla.pendientes_para_finiquito($1::uuid, $2::uuid, array[$3::uuid], array[$4::date])`;
    const parametros = [finiquitoId, escenario.grupoDePagoId, escenario.trabajadorId, FIN];

    const propias = await llamar<{ sin: boolean; novedades: string }>(propia, sql, parametros);
    const ajenas = await llamar<{ sin: boolean; novedades: string }>(ajena, sql, parametros);

    expect(propias[0]).toEqual({ sin: false, novedades: '0' });
    expect(ajenas[0]).toEqual({ sin: true, novedades: '0' });
  });

  it('con la cuenta de otra y la empresa activa de esta, la empresa de la sesión manda', async () => {
    const sql = 'select planilla.relaciones_por_liquidar($1::uuid, $2::date, $3::date, $4::uuid)::text as total';
    const respuesta = await comoAplicacion<{ total: string }>(cruzada(), {
      sql,
      parametros: [escenario.grupoDePagoId, FIN, FIN, finiquitoId],
    });

    expect(respuesta[0]!.total).toBe('1');
  });
});
