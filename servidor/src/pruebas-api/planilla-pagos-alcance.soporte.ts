import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';
import type { EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { darCuentaBancaria } from './planilla-pagos.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

/** Dos trabajadores de un mismo grupo en dos localidades: A (la del escenario) y B. */
export interface EscenarioDeDosLocalidades {
  escenario: EscenarioDePlanilla;
  localidadA: string;
  localidadB: string;
  trabajadorA: string;
  trabajadorB: string;
}

/** Suma a la persona del escenario (en A) otra en la localidad `localidadB`, las dos con cuenta bancaria. */
export async function darDeAltaLaSegundaLocalidad(
  cuenta: CuentaDePrueba,
  datos: { escenario: EscenarioDePlanilla; localidadB: string },
): Promise<EscenarioDeDosLocalidades> {
  const { escenario, localidadB } = datos;
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador(
      { ...escenario, terceroId: await nuevaPersona(cuenta) },
      { condicion: { localidadId: localidadB } },
    ),
  );
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  const trabajadorB = alta.cuerpo.trabajador.id as string;
  await darCuentaBancaria(cuenta, escenario.trabajadorId);
  await darCuentaBancaria(cuenta, trabajadorB);
  return {
    escenario,
    localidadA: escenario.localidadId,
    localidadB,
    trabajadorA: escenario.trabajadorId,
    trabajadorB,
  };
}

export interface PlanillaDeDosLocalidades {
  planillaId: string;
  reciboA: string;
  reciboB: string;
}

/** La semana `n` con cinco días de cada persona, calculada y aprobada por `aprobador`. */
export async function planillaDeDosLocalidades(
  cuenta: CuentaDePrueba,
  datos: { dos: EscenarioDeDosLocalidades; semana: number; aprobador: ClienteApi },
): Promise<PlanillaDeDosLocalidades> {
  const { dos, semana, aprobador } = datos;
  const planilla = await crearPlanillaDeLaSemana(cuenta, dos.escenario, semana);
  const lunes = new Date(Date.UTC(2026, 2, 2 + 7 * semana));
  const novedades = [dos.trabajadorA, dos.trabajadorB].flatMap((trabajadorId) =>
    [0, 1, 2, 3, 4].map((dia) => ({
      ...novedadDeDias(dos.escenario, new Date(lunes.getTime() + dia * 86_400_000).toISOString().slice(0, 10)),
      trabajadorId,
    })),
  );
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  expect((await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {})).estado).toBe(200);
  const motivo = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, motivo);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planilla.id}/recibos`)).cuerpo as Array<{
    id: string;
    trabajadorId: string;
  }>;
  const idDe = (trabajadorId: string) => recibos.find((recibo) => recibo.trabajadorId === trabajadorId)!.id;
  return { planillaId: planilla.id, reciboA: idDe(dos.trabajadorA), reciboB: idDe(dos.trabajadorB) };
}
