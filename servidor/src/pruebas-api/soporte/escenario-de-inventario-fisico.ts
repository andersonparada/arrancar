import { expect } from 'vitest';
import { activoEnUsoDe } from './escenario-de-bajas-de-activos.js';
import { crearUbicaciones } from './escenario-de-activos.js';
import { prepararBandeja } from './escenario-de-bandeja-de-activos.js';
import type { EntornoApi } from './entorno-api.js';
import type { CuentaDePrueba } from './escenarios.js';

export const INVENTARIOS = '/api/activos-fijos/inventarios';
export const TRASLADOS = '/api/activos-fijos/traslados';
export const BAJAS = '/api/activos-fijos/bajas';

/** Abre un inventario de toda la empresa y devuelve su id. */
export async function abrirInventario(cuenta: CuentaDePrueba, cambios: Record<string, unknown> = {}): Promise<string> {
  const abierto = await cuenta.propietario.post(INVENTARIOS, {
    participantes: 'Marta López y Pedro Gómez',
    ...cambios,
  });
  expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
  return abierto.cuerpo.id as string;
}

/**
 * Un inventario de toda la empresa ya cerrado donde `activoId` no se encontró (o se encontraron `cantidadEncontrada`
 * unidades, si es un grupo). Los demás activos quedan como no encontrados.
 */
export async function cerrarInventarioConFaltante(
  cuenta: CuentaDePrueba,
  activoId: string,
  cantidadEncontrada?: number,
): Promise<string> {
  const id = await abrirInventario(cuenta);
  const conteo =
    cantidadEncontrada === undefined
      ? { activoId, resultado: 'no_encontrado' }
      : { activoId, resultado: 'encontrado', cantidadEncontrada };
  const contado = await cuenta.propietario.post(`${INVENTARIOS}/${id}/contar`, conteo);
  expect(contado.estado, JSON.stringify(contado.cuerpo)).toBe(200);
  const cerrado = await cuenta.propietario.post(`${INVENTARIOS}/${id}/cerrar`, { confirmarPendientes: true });
  expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
  return id;
}

/** Un traslado de los activos a la localidad, el 5 de octubre de 2026; `cambios` lo ajusta. */
export const trasladoA = (localidadId: string, activoIds: string[], cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-10-05',
  localidadId,
  responsable: 'Marta López',
  recibidoPor: 'Marta López',
  motivo: 'Entrega para su uso',
  renglones: activoIds.map((activoId) => ({ activoId })),
  ...cambios,
});

/** Una baja por faltante propuesta por el inventario; sin `cantidad` es del activo entero. */
export const bajaPorFaltante = (activoId: string, inventarioId: string, cantidad?: number) => ({
  activoId,
  cantidad,
  fecha: '2026-11-20',
  causa: 'faltante_de_inventario',
  descripcion: 'Faltante hallado en el inventario',
  autorizadaPor: 'Gerencia',
  inventarioId,
});

/** Una cuenta con Activos fijos, dos localidades (una finca y una bodega) y las ayudas para armar inventarios. */
export async function prepararInventarios(entorno: EntornoApi, usuario: string) {
  const e = await prepararBandeja(entorno, usuario);
  const cuenta = e.cuenta;
  const finca = (await crearUbicaciones(cuenta)).localidadId;
  const tipos = (await cuenta.propietario.get('/api/empresas/tipos-de-localidad')).cuerpo as Array<{ id: string }>;
  const otra = await cuenta.propietario.post('/api/empresas/localidades', {
    ...{ codigo: 'BODEGA', nombre: 'Bodega Central', tipoId: tipos[0]!.id, activo: true },
    ...{ codigoEstablecimientoSat: null, nombreComercialSat: null, departamentoCodigo: null },
    ...{ municipioCodigo: null, direccion: null },
  });
  expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(201);
  const bodega = otra.cuerpo.id as string;

  return {
    cuenta,
    finca,
    bodega,
    /** Un activo en uso desde septiembre de 2026, trasladado el 5 de octubre a la localidad dada. */
    activoEn: async (localidadId: string, cambios: Record<string, unknown> = {}) => {
      const id = await activoEnUsoDe(cuenta, e.claseVehiculosId, { monto: '5000.00', cambios });
      const hecho = await cuenta.propietario.post(TRASLADOS, trasladoA(localidadId, [id]));
      expect(hecho.estado, JSON.stringify(hecho.cuerpo)).toBe(201);
      const ficha = await cuenta.propietario.get(`/api/activos-fijos/activos/${id}`);
      return { id, codigo: ficha.cuerpo.codigo as string };
    },
    abrir: (localidadId: string | null = finca) =>
      cuenta.propietario.post(INVENTARIOS, { localidadId, participantes: 'Marta López y Pedro Gómez' }),
    contar: (inventarioId: string, cuerpo: Record<string, unknown>) =>
      cuenta.propietario.post(`${INVENTARIOS}/${inventarioId}/contar`, cuerpo),
    cerrar: (inventarioId: string) =>
      cuenta.propietario.post(`${INVENTARIOS}/${inventarioId}/cerrar`, { confirmarPendientes: true }),
    anular: (inventarioId: string, motivo = 'Solo era una prueba') =>
      cuenta.propietario.post(`${INVENTARIOS}/${inventarioId}/anular`, { motivo }),
    detalle: async (inventarioId: string) => (await cuenta.propietario.get(`${INVENTARIOS}/${inventarioId}`)).cuerpo,
  };
}

export type EscenarioDeInventarioFisico = Awaited<ReturnType<typeof prepararInventarios>>;
