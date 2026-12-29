/** Lo que las pruebas del destajo en asueto (PL-MED) preparan aparte. */
import { expect } from 'vitest';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, type CuentaDePrueba } from './soporte/escenarios.js';

export async function conceptoExtraordinario(cuenta: CuentaDePrueba): Promise<string> {
  const concepto = await cuenta.propietario.post('/api/planilla/conceptos', {
    codigo: 'EXTRA_ASUETO',
    nombre: 'Recargo de asueto a destajo',
    nombreEnRecibo: null,
    tipo: 'ingreso',
    naturaleza: 'salario_extraordinario',
    formaDeCalculo: 'monto_fijo',
    referenciaDeProductividad: null,
    valor: null,
    proporcional: false,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: null,
    ordenEnRecibo: 520,
    imprimir: true,
    activo: true,
  });
  expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
  return concepto.cuerpo.id as string;
}

/** Alguien más que puede resolver en el panel y aprobar. */
export const quienResuelve = (entorno: EntornoApi, cuenta: CuentaDePrueba) =>
  crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Resuelve',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.calcular',
      'planilla.planillas.aprobar',
      'planilla.novedades.crear',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
