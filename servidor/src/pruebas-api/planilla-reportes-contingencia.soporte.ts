import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, datosDePuesto, nuevaPersona } from './planilla-trabajadores.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';

export const RUTA_DE_CONTINGENCIA = '/api/planilla/reportes/contingencia-laboral';
export const CORTE = '2026-12-14';
export const PERIODO_DE_CONTINGENCIA = `?desde=2026-01-01&hasta=${CORTE}`;

/** Un trabajador con su nombre tal como sale en el reporte. */
export interface PersonaDePrueba {
  trabajadorId: string;
  nombre: string;
}

/** Las tasas del IGSS, IRTRA e INTECAP sembradas (4.83, 10.67, 1 y 1 %): cada cuota se redondea sola, como la provisión. */
export function cuotasAMano(baseEnCentavos: number): number {
  return [4.83, 10.67, 1, 1].reduce((suma, tasa) => suma + Math.round((baseEnCentavos * tasa) / 100), 0);
}

/** Un puesto de oficina con sueldo semanal (no agrícola, labor intelectual, permanente). */
export async function puestoDeOficina(cuenta: CuentaDePrueba): Promise<string> {
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(900, {
      nombre: 'Oficinista de contingencia',
      actividad: 'no_agricola',
      tipoDePago: 'sueldo',
      salarioBase: '1500',
      unidadDelSalario: 'semana',
      destinoDelCosto: 'administracion',
      claseDeTrabajo: 'intelectual',
      naturalezaDeLaLabor: 'permanente',
    }),
  );
  if (puesto.estado !== 201) throw new Error(`Puesto: ${puesto.estado} ${JSON.stringify(puesto.cuerpo)}`);
  return puesto.cuerpo.id as string;
}

/** Da de alta a otra persona en la localidad y el grupo del escenario con los cambios pedidos. */
export async function altaDePersona(
  cuenta: CuentaDePrueba,
  datos: { escenario: EscenarioDePlanilla; puestoId?: string; cambios?: Parameters<typeof altaDeTrabajador>[1] },
): Promise<PersonaDePrueba> {
  const { escenario, puestoId, cambios } = datos;
  const terceroId = await nuevaPersona(cuenta);
  const base = { ...escenario, terceroId, puestoId: puestoId ?? escenario.puestoId };
  const alta = await cuenta.propietario.post('/api/planilla/trabajadores', altaDeTrabajador(base, cambios));
  if (alta.estado !== 201) throw new Error(`Alta: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  const [fila] = await comoPropietario<{ nombre: string }>(
    `select nombre_mostrar as nombre from terceros.terceros where id = $1`,
    [terceroId],
  );
  return { trabajadorId: alta.cuerpo.trabajador.id as string, nombre: fila!.nombre };
}

/** Termina la relación de la persona en la fecha y con la causa pedidas. */
export async function terminarPersona(
  cuenta: CuentaDePrueba,
  datos: { persona: PersonaDePrueba; fechaDeFin: string; causaDeFin: string },
): Promise<void> {
  const { persona, fechaDeFin, causaDeFin } = datos;
  const respuesta = await cuenta.propietario.post(`/api/planilla/trabajadores/${persona.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    constaPorEscrito: true,
    fechaDeFin,
    causaDeFin,
  });
  if (respuesta.estado !== 200) throw new Error(`Terminar: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
}

/** La semana `n` con cinco jornales de la persona del escenario, calculada y aprobada; devuelve el id de su planilla. */
export async function aprobarSemana(
  cuenta: CuentaDePrueba,
  datos: { escenario: EscenarioDePlanilla; semana: number; aprobador: ClienteApi },
): Promise<string> {
  const { escenario, semana, aprobador } = datos;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, semana);
  const lunes = new Date(Date.UTC(2026, 2, 2 + 7 * semana));
  const novedades = [0, 1, 2, 3, 4].map((dia) =>
    novedadDeDias(escenario, new Date(lunes.getTime() + dia * 86_400_000).toISOString().slice(0, 10)),
  );
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  if (calculo.estado !== 200) throw new Error(`Cálculo: ${calculo.estado} ${JSON.stringify(calculo.cuerpo)}`);
  const motivo = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, motivo);
  if (aprobada.estado !== 200) throw new Error(`Aprobar: ${aprobada.estado} ${JSON.stringify(aprobada.cuerpo)}`);
  return planilla.id;
}
