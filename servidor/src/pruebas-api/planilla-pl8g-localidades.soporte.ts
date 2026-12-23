/** PL-8g (§37.29, 1): una segunda localidad y quien solo ve la primera, para medir el tope de un retiro. */
import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, type CuentaDePrueba } from './soporte/escenarios.js';
import type { EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

/** Otra persona de la empresa, que trabaja en una segunda localidad. */
export async function trabajadorEnOtraLocalidad(
  cuenta: CuentaDePrueba,
  escenario: EscenarioDePlanilla,
): Promise<string> {
  const tipos = (await cuenta.propietario.get('/api/empresas/tipos-de-localidad')).cuerpo as Array<{ id: string }>;
  const localidad = await cuenta.propietario.post('/api/empresas/localidades', {
    codigo: 'LEJOS',
    nombre: 'Finca de lejos',
    tipoId: tipos[0]!.id,
    codigoEstablecimientoSat: null,
    nombreComercialSat: null,
    departamentoCodigo: '01',
    municipioCodigo: '01',
    direccion: 'Km 90',
    activo: true,
  });
  const terceroId = await nuevaPersona(cuenta);
  const condicion = { localidadId: localidad.cuerpo.id };
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId }, { condicion }),
  );
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  return alta.cuerpo.trabajador.id as string;
}

/** Abre retiros y solo tiene acceso a la localidad del escenario. */
export async function usuarioDeUnaLocalidad(
  entorno: EntornoApi,
  { cuenta, escenario }: { cuenta: CuentaDePrueba; escenario: EscenarioDePlanilla },
): Promise<ClienteApi> {
  const usuario = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Una',
    apellidos: 'Localidad',
    permisos: [
      'planilla.grupos-de-pago.ver-todos',
      'planilla.montos.ver',
      'planilla.pagos.ver',
      'planilla.pagos.pagar',
      'bancos.cheques.emitir',
    ],
  });
  const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [escenario.localidadId],
  });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
  return usuario;
}
