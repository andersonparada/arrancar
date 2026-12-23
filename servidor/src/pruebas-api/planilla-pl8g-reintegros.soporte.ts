/** PL-8g: la empresa con Bancos, una planilla aprobada y los descuentos de los que se reintegra por banco. */
import { expect } from 'vitest';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla } from './planilla-planillas.soporte.js';
import { crearDescuento, planillaConDias, prestamoDe } from './planilla-descuentos.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

export async function prepararReintegrosPorPagar(entorno: EntornoApi) {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reintegros por pagar',
    usuario: 'reintegrosporpagar',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  const escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  const configurar = (clave: string, valor: unknown) =>
    fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });
  await configurar('planilla.anticipos.separacion_de_funciones', 'avisar');
  await configurar('planilla.provisiones.indemnizacion', 'ninguna');
  await configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
  const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, 'Reintegros', '50000.00');
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Hallazgos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
  });
  const pagador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Paga',
    permisos: [
      ...PERMISOS_DE_PAGOS,
      'planilla.montos.ver',
      'planilla.descuentos.ver',
      'planilla.descuentos.pagar_reintegros',
    ],
  });
  const prestamo = (
    await crearDescuento(cuenta.propietario, prestamoDe(escenario, { cuota: '400.00', montoTotal: '2000.00' }))
  ).id;
  const deuda = (
    await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '100.00', montoTotal: '1000.00' }),
    )
  ).id;
  const planilla = await planillaConDias(cuenta, { escenario, semana: 0 });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla}/aprobar`, {
    motivoBajoMinimo: 'Jornal de prueba bajo el mínimo',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return { cuenta, escenario, cuentaBancariaId, aprobador, pagador, prestamo, deuda };
}
