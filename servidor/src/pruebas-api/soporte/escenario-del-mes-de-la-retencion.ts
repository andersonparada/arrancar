/** Lo que comparten las pruebas de API de LV-9: facturas al cliente agente, constancias y la opción de la empresa. */
import { expect } from 'vitest';
import type { EntornoApi } from './entorno-api.js';
import { consultar, primerDiaDelMes } from './escenario-de-documentos.js';
import { hacerAgenteElCliente, RUTA_CONSTANCIAS, RUTA_RETENCIONES } from './escenario-de-retenciones-de-venta.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  registrarCliente,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './escenario-de-ventas.js';

export const VARIABLE_DE_PRIVADOS = 'libro-de-ventas.retenciones.mes_de_aplicacion_del_iva';

export const VARIABLE_DEL_SECTOR_PUBLICO = 'libro-de-ventas.retenciones.mes_de_aplicacion_del_sector_publico';

export const dia = (mes: string, numero: number) => `${mes.slice(0, 8)}${String(numero).padStart(2, '0')}`;
export const MES_2 = primerDiaDelMes(-2);
export const MES_1 = primerDiaDelMes(-1);

export async function escenarioConAgente(entorno: EntornoApi, usuario: string): Promise<EscenarioDeVentas> {
  const escenario = await prepararEscenarioDeVentas(entorno, usuario);
  await hacerAgenteElCliente(escenario, { agenteDeRetencionIva: 'otro' });
  return escenario;
}

let consecutivo = 0;

/** Registra una factura y devuelve su documento, con las retenciones que se le proponen. */
export async function registrarFactura(escenario: EscenarioDeVentas, fechaEmision: string, total = '11200.00') {
  consecutivo += 1;
  const lineas = [{ conceptoDeIngresoId: escenario.conceptoId, total }];
  const respuesta = await escenario.cuenta.propietario.post(
    RUTA_DOCUMENTOS_DE_VENTA,
    documentoDeVentaDePrueba(escenario, { lineas, serie: 'MES', numero: String(consecutivo), fechaEmision }),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.documento as { id: string; retenciones: { id: string; regla: string }[] };
}

/** Una factura de Q11,200.00 (retención esperada de Q180.00 con un agente privado); devuelve la de la retención. */
export async function facturaDe(escenario: EscenarioDeVentas, fechaEmision: string, total?: string) {
  return (await registrarFactura(escenario, fechaEmision, total)).retenciones[0]!.id;
}

/** Otro cliente de la misma empresa, con sus datos fiscales: el escenario queda apuntando a él. */
export async function conOtroCliente(
  escenario: EscenarioDeVentas,
  nombre: string,
  datos: Record<string, unknown>,
): Promise<EscenarioDeVentas> {
  const cliente = await registrarCliente(escenario.cuenta, nombre);
  const otro = { ...escenario, ...cliente };
  await hacerAgenteElCliente(otro, datos);
  return otro;
}

export function anotarConstancia(
  escenario: EscenarioDeVentas,
  retencionId: string,
  cambios: Record<string, unknown> = {},
) {
  consecutivo += 1;
  return escenario.cuenta.propietario.post(RUTA_CONSTANCIAS, {
    clienteId: escenario.clienteId,
    impuesto: 'iva',
    numero: `K-${consecutivo}`,
    fecha: dia(MES_1, 12),
    total: '180.00',
    retencionIds: [retencionId],
    ...cambios,
  });
}

/** La cambia Soporte, a pedido de la empresa y con motivo. */
async function ponerMes(entorno: EntornoApi, variable: string, { empresaId, ...cuerpo }: Record<string, unknown>) {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  return entorno.soporte.put(`/api/configuracion/${variable}`, { nivel: 'empresa', ...cuerpo });
}

export const ponerMesDePrivados = (entorno: EntornoApi, empresaId: string, cuerpo: Record<string, unknown>) =>
  ponerMes(entorno, VARIABLE_DE_PRIVADOS, { empresaId, ...cuerpo });

export const ponerMesDelSectorPublico = (entorno: EntornoApi, empresaId: string, cuerpo: Record<string, unknown>) =>
  ponerMes(entorno, VARIABLE_DEL_SECTOR_PUBLICO, { empresaId, ...cuerpo });

/** Las retenciones de IVA que la foto de una declaración resta, en quetzales. */
export function retenidoEnLaFoto(declarada: { cuerpo: any }): string | undefined {
  const ventas = declarada.cuerpo.declaracion.foto.ventas ?? [];
  return ventas[0]?.cifras.find((c: { clave: string }) => c.clave === 'retenciones_de_iva')?.valor;
}

export async function periodoGuardado(retencionId: string): Promise<string> {
  const [fila] = await consultar<{ periodo: string }>(
    'select periodo_de_aplicacion::text as periodo from libro_de_ventas.retenciones_recibidas where id = $1',
    [retencionId],
  );
  return fila!.periodo;
}

/** La retención de un documento del sistema anterior. */
export const informarSaldoInicial = (
  escenario: EscenarioDeVentas,
  fecha: string,
  cambios: Record<string, unknown> = {},
) =>
  escenario.cuenta.propietario.post(RUTA_RETENCIONES, {
    clienteId: escenario.clienteId,
    referenciaDeSaldoInicial: 'A-100',
    fecha,
    regla: 'iva_otro_agente',
    base: '1200.00',
    monto: '180.00',
    ...cambios,
  });

export const ponerInicio = (escenario: EscenarioDeVentas, fechaDeInicio: string) =>
  escenario.cuenta.propietario.put(`/api/empresas/${escenario.cuenta.empresaId}/carga-inicial`, { fechaDeInicio });
