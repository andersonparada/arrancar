/** Lo común de las pruebas de la bandeja «Por cobrar sin cartera» (CXC-1s). */
import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { usarEntornoApi } from './entorno-api.js';
import { HOY } from './escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO,
  type EscenarioDeVentas,
} from './escenario-de-ventas.js';
import { fijarTopeDeCobroDirecto } from '../ventas-y-cobros.soporte.js';

export const RUTA = '/api/cuentas-por-cobrar';
export const BANDEJA = `${RUTA}/sin-cartera`;
export const porCobrar = (monto: string) => ({ clase: 'por_cobrar_sin_cartera', monto });

/** Una empresa con Libro de ventas y cartera, y los pasos que repiten las pruebas. Se llama al nivel del archivo. */
export function usarEscenarioSinAuxiliar(nombre: string) {
  const entorno = usarEntornoApi();
  let escenario: EscenarioDeVentas;
  const propietario = (): ClienteApi => escenario.cuenta.propietario;

  const cartera = (encendida: boolean) =>
    comoPropietario(
      'update cuentas_por_cobrar.funciones_de_empresa set cartera = $2, credito = $2 where empresa_id = $1',
      [escenario.cuenta.empresaId, encendida],
    );

  const facturar = async (numero: string, liquidacion: unknown, cambios: Record<string, unknown> = {}) => {
    await cartera(false);
    const cuerpo = documentoDeVentaDePrueba(escenario, { serie: 'SC', numero, liquidacion, ...cambios });
    const respuesta = await propietario().post(RUTA_LIBRO, cuerpo);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    await cartera(true);
    return respuesta.cuerpo.documento.id as string;
  };

  const bandeja = async () => (await propietario().get(BANDEJA)).cuerpo as Array<Record<string, any>>;
  const deLaBandeja = async (documentoId: string) => (await bandeja()).filter((p) => p.documentoId === documentoId);
  const ingresar = (documentoId: string, clase = 'por_cobrar_sin_cartera') =>
    propietario().post(`${BANDEJA}/ingresar`, { documentos: [{ documentoId, clase }] });
  const enCartera = async (documentoId: string) =>
    (
      await propietario().get(`${RUTA}/documentos?clienteId=${escenario.clienteId}&estado=todos&limite=100`)
    ).cuerpo.elementos
      .filter((d: Record<string, unknown>) => d.documentoId === documentoId)
      .sort((a: Record<string, string>, b: Record<string, string>) => a.clase!.localeCompare(b.clase!));
  const anular = (documentoId: string, cuerpo: Record<string, unknown> = {}) =>
    propietario().post(`${RUTA_LIBRO}/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Prueba',
      ...cuerpo,
    });

  const preparar = async () => {
    escenario = await prepararEscenarioDeVentas(entorno, nombre, [
      'terceros',
      'libro-de-compras',
      'libro-de-ventas',
      'cuentas-por-cobrar',
    ]);
    await fijarTopeDeCobroDirecto(entorno, escenario.cuenta.empresaId, 100000);
  };

  /** Un cobro por transferencia que abona `monto` al cargo. */
  const cobrar = async (cargoId: string, monto: string, cambios: Record<string, unknown> = {}) => {
    const respuesta = await propietario().post(`${RUTA}/cobros`, {
      clienteId: escenario.clienteId,
      forma: 'directo',
      medio: 'transferencia',
      referencia: 'T-1',
      monto,
      fecha: HOY,
      aplicaciones: [{ cargoId, monto }],
      ...cambios,
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return respuesta.cuerpo as { id: string };
  };

  /** Registra una factura o nota de hoy tal como está la cartera (no la apaga ni la enciende). */
  const registrar = (numero: string, cambios: Record<string, unknown> = {}) =>
    propietario().post(RUTA_LIBRO, documentoDeVentaDePrueba(escenario, { serie: 'SC', numero, ...cambios }));

  /** Una nota de crédito (o `tipo`) sobre la factura, por `total`. */
  const notaSobre = (factura: string, total: string, cambios: Record<string, unknown> = {}) => ({
    tipo: 'nota_de_credito',
    documentoAfectadoId: factura,
    lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total }],
    ...cambios,
  });

  const saldosAlCorte = async (corte: string, clienteId = escenario.clienteId) =>
    (await propietario().get(`${RUTA}/clientes/${clienteId}/saldos?corte=${corte}`)).cuerpo as {
      cargos: { id: string; saldo: string }[];
      abonos: { id: string; saldo: string }[];
    };

  /** Lo que la cartera tiene de esos documentos del libro: cargos menos abonos, en quetzales. */
  const neto = async (...documentoIds: string[]) => {
    let centavos = 0;
    for (const id of documentoIds) {
      for (const d of await enCartera(id)) {
        if (d.estado === 'vigente') centavos += (d.clase === 'cargo' ? 100 : -100) * Number(d.saldo);
      }
    }
    return Math.round(centavos) / 100;
  };

  return {
    entorno,
    registrar,
    notaSobre,
    saldosAlCorte,
    neto,
    preparar,
    escenario: () => escenario,
    propietario,
    cartera,
    facturar,
    deLaBandeja,
    ingresar,
    enCartera,
    anular,
    cobrar,
  };
}
