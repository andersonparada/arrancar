/** Todo permiso que se puede asignar se puede dar directo a un usuario: la base acepta cualquier clave declarada. */
import { expect, it } from 'vitest';
import { definicionesModulos } from '../modulos/indice.js';
import { CONTRASENA_DE_PRUEBA, darDeAltaCuenta } from './soporte/escenarios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();

it('se dan directos todos los permisos asignables, también los que llevan guion bajo', async () => {
  const opcionales = definicionesModulos.filter((modulo) => !modulo.esencial);
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Permisos directos',
    usuario: 'permisosdirectos',
    modulos: opcionales.map(({ clave }) => clave),
  });
  const asignables = definicionesModulos
    .flatMap(({ permisos }) => permisos)
    .filter(({ soloSuperacceso, enPreparacion }) => !soloSuperacceso && !enPreparacion)
    .map(({ clave }) => clave);
  const creado = await cuenta.propietario.post('/api/usuarios', {
    nombres: 'Todos',
    apellidos: 'Directos',
    contrasena: CONTRASENA_DE_PRUEBA,
    empresaIds: [cuenta.empresaId],
    rolIds: [],
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);

  const asignado = await cuenta.propietario.put(`/api/usuarios/${creado.cuerpo.id}/permisos`, {
    rolIds: [],
    permisos: asignables,
  });

  const rol = await cuenta.propietario.post('/api/roles', { nombre: 'Todo marcado a mano', permisos: asignables });

  expect(asignado.estado, JSON.stringify(asignado.cuerpo)).toBeLessThan(300);
  expect(rol.estado, JSON.stringify(rol.cuerpo)).toBe(201);
  expect(asignables).toEqual(expect.arrayContaining(['planilla.retenciones.solicitar_liberacion']));
});
