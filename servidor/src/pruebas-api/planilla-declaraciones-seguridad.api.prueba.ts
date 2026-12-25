import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  MES,
  RUTA_DE_DECLARACIONES,
  RUTA_DEL_ISR,
  afiliadoConSueldoMensual,
  inscribirEnElIgss,
  planillaDeMarzo,
} from './planilla-declaraciones.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

/**
 * PL-10, lo más delicado: las funciones `security definer` suman solo la empresa de la sesión, la declaración trae el total
 * de la empresa aunque quien la prepara vea una sola localidad, la aplicación no reescribe cifras ni borra, y cada acción
 * tiene su permiso.
 */
const entorno = usarEntornoApi();
let propia: CuentaDePrueba;
let ajena: CuentaDePrueba;
let restringido: ClienteApi;
let declaracionId: string;
let planillaA: string;
let planillaB: string;
const sesion = (cuenta: CuentaDePrueba) => ({ cuentaId: cuenta.cuentaId, empresaId: cuenta.empresaId });

const preguntar = <T extends Record<string, unknown>>(cuenta: CuentaDePrueba, consulta: string) =>
  comoAplicacion<T>(sesion(cuenta), { sql: consulta, parametros: [MES] });

async function sembrarCuenta(cuenta: CuentaDePrueba, base: number): Promise<{ a: string; b: string }> {
  await inscribirEnElIgss(cuenta);
  const aprobar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: `Seguridad ${base}`,
    permisos: [
      'planilla.planillas.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
      'planilla.montos.ver',
      'planilla.planillas.aprobar',
    ],
  });
  const a = await planillaDeMarzo(cuenta, {
    escenario: await afiliadoConSueldoMensual(cuenta, { n: base, numeroDeAfiliacion: `88${base}1` }),
    aprobador: aprobar,
  });
  const b = await planillaDeMarzo(cuenta, {
    escenario: await afiliadoConSueldoMensual(cuenta, { n: base + 1, numeroDeAfiliacion: `88${base}2` }),
    aprobador: aprobar,
  });
  return { a, b };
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
  const modulos = ['terceros', 'planilla', 'bancos'];
  propia = await darDeAltaCuenta(entorno, { nombre: 'Seguridad propia', usuario: 'propietarioseguridadprop', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Seguridad ajena', usuario: 'propietarioseguridadaje', modulos });
  ({ a: planillaA, b: planillaB } = await sembrarCuenta(propia, 10));
  await sembrarCuenta(ajena, 20);
  restringido = await crearUsuarioConPermisos(entorno, propia, {
    nombres: 'Restringido',
    apellidos: 'A una localidad',
    permisos: [
      'planilla.planillas.ver',
      'planilla.montos.ver',
      'planilla.declaraciones.ver',
      'planilla.declaraciones.preparar',
    ],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

describe('las funciones de la declaración y del ISR', () => {
  it('resumen_para_declarar suma solo la empresa de la sesión', async () => {
    const consulta = 'select trabajadores, patronal::text from planilla.resumen_para_declarar($1::date)';

    const propios = await preguntar<{ trabajadores: number; patronal: string }>(propia, consulta);
    const sinNada = await comoAplicacion<{ trabajadores: number }>(
      { cuentaId: propia.cuentaId, empresaId: '00000000-0000-0000-0000-000000000000' },
      { sql: consulta, parametros: [MES] },
    );

    expect(propios[0]).toMatchObject({ trabajadores: 2, patronal: '853.60' });
    expect(sinNada[0]).toMatchObject({ trabajadores: 0 });
  });

  it('isr_retenido_del_mes suma solo la empresa de la sesión, por devengo y por pago', async () => {
    const devengo = `select planilla.isr_retenido_del_mes($1::date, 'devengo')::text as total`;
    const [planilla] = await comoPropietario<{ mes: string }>(
      `select to_char(fecha_de_pago, 'YYYY-MM-01') as mes from planilla.planillas where id = $1`,
      [planillaA],
    );
    const porPago = `select planilla.isr_retenido_del_mes('${planilla!.mes}'::date, 'pago')::text as total`;

    expect((await preguntar<{ total: string }>(propia, devengo))[0]!.total).toBe('800.00');
    expect((await preguntar<{ total: string }>(ajena, devengo))[0]!.total).toBe('800.00');
    const propiaPorPago = await comoAplicacion<{ total: string }>(sesion(propia), { sql: porPago, parametros: [] });
    expect(Number(propiaPorPago[0]!.total)).toBeGreaterThanOrEqual(0);
    const otroMes = await comoAplicacion<{ total: string }>(sesion(propia), {
      sql: `select planilla.isr_retenido_del_mes('2025-01-01'::date, 'devengo')::text as total`,
      parametros: [],
    });
    expect(otroMes[0]!.total).toBe('0');
  });

  it('el rastro de la configuración auditada de Planilla es permanente', async () => {
    const permanente = await comoPropietario<{ recurso: string }>(
      "select recurso from core.recursos_de_auditoria_permanente where recurso = 'planilla.configuracion'",
      [],
    );

    expect(permanente).toHaveLength(1);
  });

  it('una sesión sin empresa no suma nada', async () => {
    const respuesta = await comoAplicacion<{ total: string }>(
      { cuentaId: propia.cuentaId, empresaId: '' },
      { sql: `select planilla.isr_retenido_del_mes($1::date, 'devengo')::text as total`, parametros: [MES] },
    );

    expect(respuesta[0]!.total).toBe('0');
  });
});

describe('con `permitir`, quien ve una sola localidad prepara la declaración de toda la empresa', () => {
  beforeAll(async () => {
    await fijarVariableDePlanilla(entorno, propia.empresaId, {
      clave: 'planilla.declaraciones.con_alcance_parcial',
      valor: 'permitir',
    });
  });

  it('no ve las planillas, pero el total es el de las dos', async () => {
    const lista = await restringido.get(RUTA_DE_PLANILLAS);
    const ids = ((lista.cuerpo as Array<{ id: string }>) ?? []).map(({ id }) => id);
    const declaracion = await restringido.post(RUTA_DE_DECLARACIONES, { mes: MES });

    expect(ids).not.toContain(planillaA);
    expect(ids).not.toContain(planillaB);
    expect(declaracion.estado, JSON.stringify(declaracion.cuerpo)).toBe(201);
    expect(declaracion.cuerpo).toMatchObject({ trabajadores: 2, base: '8000.00', total: '1400.00' });
    declaracionId = declaracion.cuerpo.id;
  });
});

describe('la aplicación no reescribe ni borra', () => {
  it('no cambia las cifras ni borra declaraciones, y tampoco borra pagos de ISR', async () => {
    const cifras = await rechazoDe({}, `update planilla.declaraciones_de_igss set total = 1 where id = $1`, {
      parametros: [declaracionId],
    });
    const base = await rechazoDe({}, `update planilla.declaraciones_de_igss set base = 1 where id = $1`, {
      parametros: [declaracionId],
    });
    const borrar = await rechazoDe({}, 'delete from planilla.declaraciones_de_igss');
    const borrarIsr = await rechazoDe({}, 'delete from planilla.pagos_de_isr_retenido');
    const monto = await rechazoDe({}, 'update planilla.pagos_de_isr_retenido set monto = 1');

    for (const rechazo of [cifras, base, borrar, borrarIsr, monto]) expect(rechazo?.codigo).toBe('42501');
  });
});

describe('cada acción tiene su permiso', () => {
  const crear = (permisos: string[], nombre: string) =>
    crearUsuarioConPermisos(entorno, propia, {
      nombres: nombre,
      apellidos: 'De permisos',
      permisos: ['planilla.montos.ver', 'planilla.declaraciones.ver', ...permisos],
    });

  it('presentar, pagar y anular exigen el suyo, y lo mismo el ISR', async () => {
    const soloPreparar = await crear(['planilla.declaraciones.preparar'], 'Preparador');
    const soloPresentar = await crear(['planilla.declaraciones.presentar'], 'Presentador');
    const soloPagar = await crear(['planilla.declaraciones.pagar'], 'Pagador');
    const soloAnular = await crear(['planilla.declaraciones.anular'], 'Anulador');
    const base = `${RUTA_DE_DECLARACIONES}/${declaracionId}`;
    const cuentaBancariaId = (await cuentaConChequera(propia.propietario, 'Seguridad', '50000.00')).cuentaBancariaId;

    const respuestas = await Promise.all([
      soloPreparar.post(`${base}/presentada`, { numeroDePlanillaIgss: 'PL-SEG-1', totalDeLaBoleta: '700.00' }),
      soloPagar.post(`${base}/presentada`, { numeroDePlanillaIgss: 'PL-SEG-1', totalDeLaBoleta: '700.00' }),
      soloPresentar.post(`${base}/pagar`, { cuentaBancariaId }),
      soloAnular.post(`${base}/pagar`, { cuentaBancariaId }),
      soloPresentar.post(`${base}/anular`, { motivo: 'Sin permiso de anular' }),
      soloPagar.post(`${base}/anular`, { motivo: 'Sin permiso de anular' }),
      soloPresentar.post(RUTA_DEL_ISR, { mes: MES, cuentaBancariaId }),
      soloPagar.post(`${RUTA_DEL_ISR}/${declaracionId}/anular`, { motivo: 'Sin permiso de anular' }),
      soloPresentar.post(RUTA_DE_DECLARACIONES, { mes: MES }),
    ]);

    expect(respuestas.map(({ estado }) => estado)).toEqual([403, 403, 403, 403, 403, 403, 403, 403, 403]);
  });
});
