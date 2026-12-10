import { expect } from 'vitest';
import type { EntornoApi } from './entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './escenario-de-ciclos.js';
import {
  configurarEmpresa,
  consultar,
  documentoDePrueba,
  registrarProveedor,
  RUTA_DOCUMENTOS,
  type EscenarioDeDocumentos,
} from './escenario-de-documentos.js';
import { conceptoGeneral, crearCuentaBancaria } from './escenarios-de-bancos.js';

export const RUTA_DE_ASIGNACIONES = '/api/cultivos/asignaciones';
export const RUTA_POR_ASIGNAR = '/api/cultivos/por-asignar';
export const MODULOS_DE_ASIGNACIONES = ['bancos'];

/** Una cuenta con Cultivos, Libro de compras y Bancos: un rubro, un proveedor y una cuenta bancaria con saldo. */
export interface EscenarioDeAsignaciones {
  siembras: EscenarioDeSiembras;
  documentos: EscenarioDeDocumentos;
  rubroId: string;
  cuentaBancariaId: string;
  conceptoBancarioId: string;
}

export const propietarioDe = (e: EscenarioDeAsignaciones) => e.siembras.cuenta.propietario;

export async function armarEscenarioDeAsignaciones(
  entorno: EntornoApi,
  usuario: string,
  modulos: string[] = MODULOS_DE_ASIGNACIONES,
) {
  const siembras = await armarEscenarioDeSiembras(entorno, usuario, modulos);
  const { cuenta } = siembras;
  await configurarEmpresa(cuenta);
  const { proveedorId, terceroId } = await registrarProveedor(cuenta, 'Fletes El Quiroa');
  const concepto = await cuenta.propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    nombre: 'Fletes',
    tipoPorOmision: 'servicio',
    esProductoAgropecuario: false,
    esActivoFijo: false,
    activo: true,
  });
  expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
  const rubro = await cuenta.propietario.post('/api/cultivos/rubros', { nombre: 'Fletes', orden: 1, activo: true });
  expect(rubro.estado).toBe(201);
  return {
    siembras,
    documentos: { cuenta, proveedorId, terceroId, conceptoId: concepto.cuerpo.id, combustibleId: '' },
    rubroId: rubro.cuerpo.id as string,
    cuentaBancariaId: await crearCuentaBancaria(cuenta.propietario, `Cuenta ${usuario}`),
    conceptoBancarioId: await conceptoGeneral(cuenta.propietario),
  } satisfies EscenarioDeAsignaciones;
}

let contador = 0;

/** Un ciclo de maíz en una parcela nueva de la localidad del escenario. */
export async function nuevoCicloDe(e: EscenarioDeAsignaciones): Promise<string> {
  contador += 1;
  const parcelaId = await crearParcelaSembrable(e.siembras, { codigo: `AS-${contador}`, uso: 'cultivo_anual' });
  const creado = await propietarioDe(e).post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(e.siembras, parcelaId, { codigo: `ASG-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

/** Registra una factura de una línea (Q1,120.00 con IVA: Q1,000.00 de costo) y devuelve sus ids. */
export async function registrarFactura(e: EscenarioDeAsignaciones, cambios: Record<string, unknown> = {}) {
  const respuesta = await propietarioDe(e).post(RUTA_DOCUMENTOS, documentoDePrueba(e.documentos, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const documentoId = respuesta.cuerpo.documento.id as string;
  const lineas = await consultar<{ id: string }>(
    'select id from libro_de_compras.lineas_de_documento where documento_id = $1 order by numero',
    [documentoId],
  );
  return { documentoId, lineaId: lineas[0]!.id };
}

/** Un egreso de Bancos sin factura (una nota de débito) y su id. */
export async function registrarEgreso(e: EscenarioDeAsignaciones, monto: string, conceptoId = e.conceptoBancarioId) {
  const creada = await propietarioDe(e).post('/api/bancos/notas', {
    tipo: 'debito',
    fecha: '2026-02-10',
    monto,
    referencia: 'Flete',
    beneficiario: 'Transportista',
    observaciones: null,
    cuentaBancariaId: e.cuentaBancariaId,
    conceptoId,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

export const cuerpoDeAsignacion = (e: EscenarioDeAsignaciones, cambios: Record<string, unknown>) => ({
  rubroId: e.rubroId,
  observaciones: null,
  ...cambios,
});
