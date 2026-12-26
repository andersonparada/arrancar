import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import { cuadrillaPropia, crearCuadrilla } from './planilla-cuadrillas.soporte.js';
import { apagarElComplemento, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

export const RUTA_DE_DIAS = '/api/planilla/dias-de-cuadrilla';

let consecutivo = 0;

/** Da de alta a tantas personas como se pidan, con el puesto del escenario, y devuelve sus ids. */
export async function darDeAltaVarias(
  cuenta: CuentaDePrueba,
  escenario: EscenarioDePlanilla,
  { cuantas, puestoId }: { cuantas: number; puestoId: string },
): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < cuantas; i += 1) {
    const terceroId = await nuevaPersona(cuenta);
    const alta = await cuenta.propietario.post(
      '/api/planilla/trabajadores',
      altaDeTrabajador({ ...escenario, terceroId }, { condicion: { puestoId } }),
    );
    expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
    ids.push(alta.cuerpo.trabajador.id);
  }
  return ids;
}

export const nuevaCuadrilla = (cuenta: CuentaDePrueba, escenario: EscenarioDePlanilla) =>
  crearCuadrilla(cuenta, cuadrillaPropia(escenario));

/** Como si hubiera entrado ese día: el alta de las pruebas siempre empieza el 2 de marzo. */
export const moverElIngreso = (trabajadorId: string, fecha: string) =>
  comoPropietario('update planilla.relaciones_laborales set fecha_de_inicio = $2 where trabajador_id = $1', [
    trabajadorId,
    fecha,
  ]);

/** Una labor con su forma de pago y, si se da, su precio general desde el inicio de las pruebas. */
export async function crearForma(
  cuenta: CuentaDePrueba,
  forma: Record<string, unknown>,
  {
    precio,
    peligrosa = false,
    actividad = 'agricola',
  }: { precio?: string; peligrosa?: boolean; actividad?: string } = {},
): Promise<string> {
  consecutivo += 1;
  const labor = await cuenta.propietario.post('/api/planilla/labores', {
    nombre: `Faena ${consecutivo}`,
    destinoDelCosto: null,
    actividad,
    peligrosa,
  });
  expect(labor.estado, JSON.stringify(labor.cuerpo)).toBe(201);
  const conForma = await cuenta.propietario.post(`/api/planilla/labores/${labor.cuerpo.id}/formas`, forma);
  expect(conForma.estado, JSON.stringify(conForma.cuerpo)).toBe(201);
  const formaId = conForma.cuerpo.formas[0].id as string;
  if (precio) {
    const puesto = await cuenta.propietario.post('/api/planilla/precios-de-labor', {
      formaDeLaborId: formaId,
      localidadId: null,
      precio,
      vigenteDesde: '2026-03-02',
      motivo: 'Precio de la temporada',
      acuerdoFirmadoEn: null,
    });
    expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(201);
  }
  return formaId;
}

export const presente = (trabajadorId: string, cambios: Record<string, unknown> = {}) => ({
  ref: trabajadorId,
  trabajadorId,
  situacion: 'presente',
  ...cambios,
});

export const tarjeta = (formaDeLaborId: string, personas: string[], cambios: Record<string, unknown> = {}) => ({
  formaDeLaborId,
  orden: 1,
  renglones: personas.map((persona) => ({ persona })),
  ...cambios,
});

export const cuerpoDelDia = (
  escenario: EscenarioDePlanilla,
  datos: { cuadrillaId: string; fecha: string; personas: unknown[]; tarjetas?: unknown[] } & Record<string, unknown>,
) => ({ claveDeIdempotencia: randomUUID(), localidadId: escenario.localidadId, ...datos });

export interface EscenarioDelDia {
  cuenta: CuentaDePrueba;
  escenario: EscenarioDePlanilla;
  /** El del escenario primero. */
  gente: string[];
  formas: { porDia: string; porCaja: string; porHora: string };
}

/** Una empresa con jornal de Q130, sin complemento ni provisión, 30 personas y una forma de pago de cada clase. */
export async function prepararElDia(
  entorno: EntornoApi,
  nombre: string,
  alta: string | { usuario: string; modulosAdemas: string[] },
): Promise<EscenarioDelDia> {
  const { usuario, modulosAdemas } = typeof alta === 'string' ? { usuario: alta, modulosAdemas: [] } : alta;
  const modulos = ['terceros', 'planilla', ...modulosAdemas];
  const cuenta = await darDeAltaCuenta(entorno, { nombre, usuario, modulos });
  const escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '130' });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.provisiones.indemnizacion', 'ninguna');
  // Estas semanas se anotan a medias a propósito: el motivo por días sin anotar lo prueba `planilla-alta-campo`.
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  const [fila] = await comoPropietario<{ puesto_id: string }>(
    'select puesto_id from planilla.condiciones where id = $1',
    [escenario.condicionId],
  );
  const conEsteJornal = { ...escenario, puestoId: fila!.puesto_id };
  const otras = await darDeAltaVarias(cuenta, conEsteJornal, { cuantas: 29, puestoId: fila!.puesto_id });
  const formas = {
    porDia: await crearForma(cuenta, { forma: 'dia', usaJornalDeLaPersona: true }),
    porCaja: await crearForma(cuenta, { forma: 'destajo', unidad: 'caja' }, { precio: '2' }),
    porHora: await crearForma(cuenta, { forma: 'hora', usaJornalDeLaPersona: false }, { precio: '16' }),
  };
  return { cuenta, escenario, gente: [escenario.trabajadorId, ...otras], formas };
}
