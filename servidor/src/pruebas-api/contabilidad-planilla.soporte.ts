import { expect } from 'vitest';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';

export type RolesDePrueba = Record<
  'banco' | 'porCobrar' | 'retenciones' | 'sueldos' | 'gasto' | 'cuotas' | 'isr' | 'deudas',
  string
>;

/** Una empresa con Planilla, Bancos y Contabilidad lista para aprobar planillas: plan de cuentas, enlaces y el aprobador. */
export interface ContabilidadDePlanilla {
  cuenta: CuentaDePrueba;
  escenario: EscenarioDePlanilla;
  aprobador: ClienteApi;
  cuentas: RolesDePrueba;
  cuentaBancariaId: string;
  chequeraId: string;
  enlazar: (rol: string, llave: string | null, cuentaId: string) => Promise<void>;
}

async function enlazarElGasto(contabilidad: ContabilidadDePlanilla) {
  const { cuenta, cuentas, enlazar } = contabilidad;
  for (const rol of ['planilla_administracion', 'planilla_ventas', 'mano_de_obra_de_produccion']) {
    const llaves = (await cuenta.propietario.get(`/api/contabilidad/enlaces/llaves/${rol}`)).cuerpo;
    for (const { llave } of llaves as { llave: string }[]) await enlazar(rol, llave, cuentas.gasto);
  }
  const cuotas = (await cuenta.propietario.get('/api/contabilidad/enlaces/llaves/cuotas_de_seguridad_social_por_pagar'))
    .cuerpo as { llave: string }[];
  for (const { llave } of cuotas) await enlazar('cuotas_de_seguridad_social_por_pagar', llave, cuentas.cuotas);
}

async function crearElPlan(cuenta: CuentaDePrueba): Promise<RolesDePrueba> {
  const raiz = { esDeDetalle: false, naturaleza: 'deudora' };
  await cuenta.propietario.post('/api/contabilidad/cuentas', {
    codigo: '1',
    nombre: 'Activo',
    ...raiz,
    tipo: 'balance',
  });
  await cuenta.propietario.post('/api/contabilidad/cuentas', {
    codigo: '2',
    nombre: 'Gastos',
    ...raiz,
    tipo: 'resultados',
  });
  const detalle = (codigo: string, nombre: string, resultados = false) =>
    crearCuentaDeDetalle(cuenta.propietario, { codigo, nombre, resultados });
  return {
    banco: await detalle('1.1', 'Banco de planilla'),
    porCobrar: await detalle('1.2', 'Cuentas por cobrar a empleados'),
    retenciones: await detalle('1.3', 'Retenciones a terceros por pagar'),
    sueldos: await detalle('1.4', 'Sueldos por pagar'),
    cuotas: await detalle('1.5', 'Cuotas por pagar'),
    isr: await detalle('1.6', 'ISR por pagar'),
    deudas: await detalle('1.9', 'Préstamos y deudas de empleados'),
    gasto: await detalle('2.1', 'Sueldos y jornales', true),
  };
}

/**
 * Fija el inicio de la empresa y el de la contabilidad, y deja el plan de cuentas y la cuenta con chequera. Con la
 * contabilidad posterior, la chequera se crea antes, con la carga inicial abierta, que luego se cierra.
 */
async function iniciarLaContabilidad(cuenta: CuentaDePrueba, datos: DatosDelInicio) {
  const desde = datos.inicio ?? '2026-01-01';
  const empresaDesde = datos.inicioDeLaEmpresa ?? desde;
  const posterior = empresaDesde !== desde;
  await fijarElInicioDeLaEmpresa(cuenta, empresaDesde);
  const chequera = () => cuentaConChequera(cuenta.propietario, datos.nombre, '50000.00');
  const antes = posterior ? await chequera() : null;
  if (posterior) {
    const cierre = await cuenta.propietario.post(rutaDeCarga(cuenta, 'cerrar'), { motivo: 'Lista' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBeLessThan(300);
  }
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: desde,
    caso: posterior ? 'posterior' : 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const cuentas = await crearElPlan(cuenta);
  return { cuentas, ...(antes ?? (await chequera())) };
}

interface DatosDelInicio {
  nombre: string;
  inicio?: string;
  inicioDeLaEmpresa?: string;
}

/**
 * Deja lista la empresa de las pruebas contables de planilla; el rol de deudas queda sin enlazar (cada prueba decide). La
 * persona empieza el 2 de marzo de 2026, salvo que se diga otro `ingreso`.
 */
export async function prepararContabilidadDePlanilla(
  entorno: EntornoApi,
  datos: { nombre: string; usuario: string; inicio?: string; inicioDeLaEmpresa?: string; ingreso?: string },
): Promise<ContabilidadDePlanilla> {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: datos.nombre,
    usuario: datos.usuario,
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  const escenario = await prepararPlanilla(cuenta, {
    jornalDelPuesto: '300',
    ...(datos.ingreso && { relacion: { fechaDeInicio: datos.ingreso } }),
  });
  return armarContabilidadDePlanilla(entorno, { cuenta, escenario }, datos);
}

/** Lo mismo sobre una empresa ya armada, con su escenario de Planilla y esos tres módulos entre los suyos. */
export async function armarContabilidadDePlanilla(
  entorno: EntornoApi,
  { cuenta, escenario }: Pick<ContabilidadDePlanilla, 'cuenta' | 'escenario'>,
  datos: DatosDelInicio,
): Promise<ContabilidadDePlanilla> {
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: datos.nombre,
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  const { cuentas, cuentaBancariaId, chequeraId } = await iniciarLaContabilidad(cuenta, datos);
  const enlazar = async (rol: string, llave: string | null, cuentaId: string) => {
    const respuesta = await cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
    expect(respuesta.estado, `${rol}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
  };
  const contabilidad = { cuenta, escenario, aprobador, cuentas, cuentaBancariaId, chequeraId, enlazar };
  await enlazarLoBasico(contabilidad);
  return contabilidad;
}

async function enlazarLoBasico(contabilidad: ContabilidadDePlanilla) {
  const { cuentas, cuentaBancariaId, enlazar } = contabilidad;
  await enlazar('cuenta_bancaria', cuentaBancariaId, cuentas.banco);
  await enlazar('cuentas_por_cobrar_a_empleados', null, cuentas.porCobrar);
  await enlazar('retenciones_a_terceros_por_pagar', null, cuentas.retenciones);
  await enlazar('sueldos_por_pagar', null, cuentas.sueldos);
  await enlazar('isr_de_asalariados_por_pagar', null, cuentas.isr);
  const provisiones = await crearCuentaDeDetalle(contabilidad.cuenta.propietario, {
    codigo: '1.7',
    nombre: 'Provisiones laborales',
  });
  for (const rol of ['provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones', 'provision_indemnizacion']) {
    await enlazar(rol, null, provisiones);
  }
  await enlazarElGasto(contabilidad);
}
