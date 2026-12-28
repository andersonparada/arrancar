import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, type CuentaDePrueba } from './soporte/escenarios.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';

let puestos = 0;

export async function crearPuesto(cuenta: CuentaDePrueba, cambios: Record<string, unknown>): Promise<string> {
  puestos += 1;
  const respuesta = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(700 + puestos, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id;
}

export async function crearConceptoPorUnidad(
  cuenta: CuentaDePrueba,
  codigo: string,
  valor: string | null,
): Promise<string> {
  const respuesta = await cuenta.propietario.post('/api/planilla/conceptos', {
    codigo,
    nombre: `Pago por ${codigo.toLowerCase()}`,
    nombreEnRecibo: null,
    tipo: 'ingreso',
    naturaleza: 'salario_ordinario',
    formaDeCalculo: 'por_unidad',
    referenciaDeProductividad: null,
    valor,
    proporcional: false,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: 'caja',
    ordenEnRecibo: 510,
    imprimir: true,
    activo: true,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id;
}

/** Un concepto pagado por día, con su propio precio. */
export async function crearConceptoPorDia(
  cuenta: CuentaDePrueba,
  codigo: string,
  valor: string | null,
): Promise<string> {
  const respuesta = await cuenta.propietario.post('/api/planilla/conceptos', {
    codigo,
    nombre: `Pago por ${codigo.toLowerCase()}`,
    nombreEnRecibo: null,
    tipo: 'ingreso',
    naturaleza: 'salario_ordinario',
    formaDeCalculo: 'por_dia',
    referenciaDeProductividad: null,
    valor,
    proporcional: false,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: null,
    ordenEnRecibo: 510,
    imprimir: true,
    activo: true,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id;
}

/** Cambia una configuración de la empresa activa de la cuenta, con soporte. */
export async function configurar(
  { entorno, cuenta }: { entorno: EntornoApi; cuenta: CuentaDePrueba },
  clave: string,
  valor: unknown,
) {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  const respuesta = await entorno.soporte.put(`/api/configuracion/${clave}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba de cuadrillas',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

/** Alguien con los permisos dados que solo ve las localidades indicadas. */
export async function usuarioDeLocalidades(
  entorno: EntornoApi,
  cuenta: CuentaDePrueba,
  { nombre, permisos, localidadIds }: { nombre: string; permisos: string[]; localidadIds: string[] },
): Promise<ClienteApi> {
  const usuario = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: nombre,
    apellidos: 'De una localidad',
    permisos: [...permisos, 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver'],
  });
  const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
  const asignado = await cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds });
  expect(asignado.estado, JSON.stringify(asignado.cuerpo)).toBeLessThan(300);
  return usuario;
}
