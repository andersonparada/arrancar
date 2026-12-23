import { expect } from 'vitest';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import type { EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { dpiValido } from './planilla-trabajadores.soporte.js';

export const RUTA_DE_CUADRILLAS = '/api/planilla/cuadrillas';
export const RUTA_DE_JORNADAS = '/api/planilla/jornadas-de-cuadrilla';

let consecutivo = 0;

/** Una cuadrilla propia del escenario, con el trabajador de encargado y el destajo como unidad. */
export const cuadrillaPropia = (escenario: EscenarioDePlanilla, cambios: Record<string, unknown> = {}) => {
  consecutivo += 1;
  return {
    nombre: `Carga ${consecutivo}`,
    clase: 'propia',
    localidadId: escenario.localidadId,
    grupoDePagoId: escenario.grupoDePagoId,
    puestoId: escenario.puestoId,
    encargadoTrabajadorId: escenario.trabajadorId,
    conceptoDeUnidadesId: escenario.conceptos.destajo,
    unidad: 'caja',
    descripcionDelHecho: 'Fin de la temporada de carga 2026',
    vigenteDesde: '2026-03-02',
    vigenteHasta: '2026-06-30',
    ...cambios,
  };
};

export async function crearCuadrilla(cuenta: CuentaDePrueba, datos: Record<string, unknown>): Promise<string> {
  const respuesta = await cuenta.propietario.post(RUTA_DE_CUADRILLAS, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.cuadrilla?.id ?? respuesta.cuerpo.id;
}

export async function anotarJornada(
  cuenta: CuentaDePrueba,
  datos: { cuadrillaId: string; localidadId: string; fecha: string; personas?: number; unidades?: string },
): Promise<string> {
  const respuesta = await cuenta.propietario.post(RUTA_DE_JORNADAS, { personas: 2, ...datos });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.jornada.id;
}

/** Alguien que llegó sin ficha. */
export const personaNueva = () => {
  consecutivo += 1;
  return {
    nombres: `Nueva${consecutivo}`,
    apellidos: 'De cuadrilla',
    dpi: dpiValido(500_000 + consecutivo * 11),
    sexo: 'M',
    vecindadDepartamentoCodigo: '01',
    vecindadMunicipioCodigo: '01',
    fechaDeNacimiento: '1995-04-04',
  };
};

export const repartir = (cuenta: CuentaDePrueba, jornadaId: string, cuerpo: Record<string, unknown>) =>
  cuenta.propietario.put(`${RUTA_DE_JORNADAS}/${jornadaId}/reparto`, { repartidaEn: null, ...cuerpo });

/** La persona del escenario y una nueva, un día cada una. */
export const dosPersonas = (escenario: EscenarioDePlanilla) => [
  { trabajadorId: escenario.trabajadorId, jornales: '1' },
  { personaNueva: personaNueva(), jornales: '1' },
];
