import { expect } from 'vitest';
import type { EscenarioConSiembra } from './planilla-dias-cultivos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

/** Lo de Planilla que la Oficina de la finca necesita aquí; la aplicación y sus pruebas no leen la demo. */
export const DE_LA_OFICINA = [
  'planilla.labores.ver',
  'planilla.labores.crear',
  'planilla.precios-de-labor.ver',
  'planilla.precios-de-labor.crear',
  'planilla.dias-de-cuadrilla.ver',
  'planilla.dias-de-cuadrilla.crear',
  'planilla.dias-de-cuadrilla.editar',
  'planilla.planillas.ver',
  'planilla.planillas.calcular',
  'planilla.grupos-de-pago.ver',
  'planilla.grupos-de-pago.ver-todos',
  'planilla.trabajadores.ver',
  'planilla.montos.ver',
];

export const cuerpoDeLabor = (nombre: string, cambios: Record<string, unknown> = {}) => ({
  nombre,
  destinoDelCosto: null,
  actividad: 'agricola',
  ...cambios,
});

export async function creado(cliente: ClienteApi, ruta: string, cuerpo: unknown) {
  const respuesta = await cliente.post(ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

/** La Oficina escribe horas extra del día que nadie anotó: ese día sigue sin pagarse y sin anotar. */
export const anotarHorasExtraDelMiercoles = (e: EscenarioConSiembra, planillaId: string, trabajadorId: string) =>
  creado(e.cuenta.propietario, `${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, {
    novedades: [
      {
        ...{ trabajadorId, fecha: '2026-05-13', clase: 'horas' },
        ...{ conceptoId: e.escenario.conceptos.horasExtra, cantidad: '2' },
      },
    ],
  });

export const cambiarLaCuadrilla = (e: EscenarioConSiembra, cambios: string) =>
  comoPropietario(`update planilla.cuadrillas set ${cambios} where id = $1`, [e.cuadrillaId]);

export const ponerDepartamento = (e: EscenarioConSiembra, departamento: string | null) =>
  comoPropietario('update empresas.localidades set departamento_codigo = $2, municipio_codigo = $3 where id = $1', [
    e.escenario.localidadId,
    departamento,
    departamento && '01',
  ]);
