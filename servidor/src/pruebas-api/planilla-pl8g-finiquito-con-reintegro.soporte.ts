/** PL-8g (§37.31): varias personas con un préstamo ya descontado en la primera semana, para terminarlas y liquidarlas. */
import { expect } from 'vitest';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);

/** Una persona más del mismo grupo y puesto, contratada el 2 de marzo. */
async function otraPersona(
  { propietario }: Awaited<ReturnType<typeof darDeAltaCuenta>>,
  escenario: EscenarioDePlanilla,
): Promise<string> {
  const cuenta = { propietario } as Parameters<typeof nuevaPersona>[0];
  const terceroId = await nuevaPersona(cuenta);
  const alta = await propietario.post('/api/planilla/trabajadores', altaDeTrabajador({ ...escenario, terceroId }));
  ok(alta);
  return alta.cuerpo.trabajador.id as string;
}

export async function prepararFiniquitoConReintegros(entorno: EntornoApi) {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito con reintegros',
    usuario: 'finiquitoreintegros',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  const conJornal = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  // Las demás personas ganan lo mismo que la primera: con el jornal de fábrica el préstamo no cabe en su pago.
  const ficha = await cuenta.propietario.get(`/api/planilla/trabajadores/${conJornal.trabajadorId}`);
  const escenario = { ...conJornal, puestoId: ficha.cuerpo.condiciones[0].puestoId as string };
  const configurar = (clave: string, valor: unknown) =>
    fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });
  await configurar('planilla.anticipos.separacion_de_funciones', 'avisar');
  await configurar('planilla.provisiones.indemnizacion', 'ninguna');
  await configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
  const personas = [
    escenario.trabajadorId,
    await otraPersona(cuenta, escenario),
    await otraPersona(cuenta, escenario),
  ] as const;
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Finiquitos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  const sinPagar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Pagar',
    permisos: [
      ...PERMISOS_DE_PAGOS,
      'planilla.montos.ver',
      'planilla.descuentos.ver',
      'planilla.descuentos.reintegrar',
    ],
  });
  const prestamos: string[] = [];
  for (const trabajadorId of personas) {
    const cambios = { trabajadorId, cuota: '100.00', montoTotal: '1000.00' };
    prestamos.push((await crearDescuento(cuenta.propietario, prestamoDe(escenario, cambios))).id);
  }
  const semana = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const dias = ['02', '03', '04', '05', '06'];
  const novedades = personas.flatMap((trabajadorId) =>
    dias.map((dia) => ({ ...novedadDeDias(escenario, `2026-03-${dia}`), trabajadorId })),
  );
  ok(await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${semana.id}/novedades`, { novedades }));
  ok(await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${semana.id}/calcular`, {}));
  const motivoBajoMinimo = 'Jornal de prueba bajo el mínimo';
  ok(await aprobador.post(`${RUTA_DE_PLANILLAS}/${semana.id}/aprobar`, { motivoBajoMinimo }));
  const { chequeraId } = await cuentaConChequera(cuenta.propietario, 'Retiros', '50000.00');
  return { cuenta, escenario, personas, prestamos, aprobador, sinPagar, semana: semana.id, chequeraId };
}
