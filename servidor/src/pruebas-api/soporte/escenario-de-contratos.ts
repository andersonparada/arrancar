import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { RUTA_DE_PARCELAS, cuerpoDeParcela } from './escenario-de-parcelas.js';

export const RUTA_DE_CONTRATOS = '/api/parcelas/contratos';

/** Un tercero de la cuenta (persona jurídica con papel de proveedor) para ser contraparte de un contrato. */
export async function crearTerceroDePrueba(usuario: ClienteApi, nombre: string): Promise<string> {
  const tercero = await usuario.post('/api/terceros', {
    tipo: 'juridica',
    razonSocial: nombre,
    papel: { tipo: 'proveedor' },
  });
  expect(tercero.estado, JSON.stringify(tercero.cuerpo)).toBe(201);
  return tercero.cuerpo.id as string;
}

/** Crea una parcela con el cliente dado y devuelve su id. */
export async function crearParcelaDePrueba(
  usuario: ClienteApi,
  base: { localidadId: string; tipoId: string },
  codigo: string,
): Promise<string> {
  const creada = await usuario.post(RUTA_DE_PARCELAS, cuerpoDeParcela(base, { codigo, nombre: `Parcela ${codigo}` }));
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

/** El cuerpo de un arrendamiento recibido en dinero, de un año; cada prueba cambia lo que le interesa. */
export const cuerpoDeContrato = (
  base: { localidadId: string; contraparteId: string; parcelaIds: string[] },
  cambios: Record<string, unknown> = {},
): Record<string, unknown> => ({
  localidadId: base.localidadId,
  clase: 'arrendamiento',
  lado: 'recibido',
  contraparteId: base.contraparteId,
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  formaDeRenta: 'dinero',
  periodicidad: 'mensual',
  montoPorPeriodo: '1500',
  moneda: 'GTQ',
  montoIncluyeIva: false,
  diaDeVencimiento: 5,
  iusiACargoDe: 'arrendador',
  parcelas: base.parcelaIds.map((parcelaId) => ({ parcelaId })),
  ...cambios,
});
