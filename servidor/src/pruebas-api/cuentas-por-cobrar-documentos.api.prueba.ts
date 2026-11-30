/**
 * CXC-1: la cartera recibe los documentos de Libro de ventas (orden `recibir_documento`), les propone el vencimiento con
 * las condiciones de crédito de la empresa, y permite corregir el vencimiento y anotar la contraseña del cliente. Libro
 * de ventas es el origen real: el interruptor de la cartera se contesta con lo que dice `funciones_de_empresa`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { ManejadorDuplicadoParaLaOrden } from '../modulos/core/mediador/aplicacion/errores.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar';
const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;
/** El id, en Libro de ventas, de la factura A-100. */
let facturaDelLibro: string;

const propietario = () => escenario.cuenta.propietario;
const registrar = (cambios: Record<string, unknown> = {}) =>
  propietario().post(RUTA_LIBRO, documentoDeVentaDePrueba(escenario, cambios));
const documentos = (consulta = '') =>
  propietario().get(`${RUTA}/documentos?clienteId=${escenario.clienteId}${consulta}`);
const sumarDias = (fecha: string, dias: number) =>
  new Date(new Date(`${fecha}T00:00:00Z`).getTime() + dias * 86_400_000).toISOString().slice(0, 10);
const auditoriaDe = (accion: string, registroId: string) =>
  comoPropietario<{ anterior: Record<string, unknown> }>(
    "select anterior from core.auditoria where recurso like 'cuentas-por-cobrar.%' and accion = $1 and registro_id = $2",
    [accion, registroId],
  );

/** Libro de ventas pregunta al módulo si admite documentos nuevos: se responde con el interruptor real de la empresa. */
function responderElInterruptor(): void {
  try {
    mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.admite_documentos_nuevos', async (_datos, operador) => {
      const [fila] = await comoPropietario<{ cartera: boolean }>(
        'select cartera from cuentas_por_cobrar.funciones_de_empresa where empresa_id = $1',
        [operador.empresaId],
      );
      return { admite: fila?.cartera ?? false };
    });
  } catch (error) {
    if (!(error instanceof ManejadorDuplicadoParaLaOrden)) throw error;
  }
}

beforeAll(async () => {
  responderElInterruptor();
  escenario = await prepararEscenarioDeVentas(entorno, 'carteradocumentos', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
  ]);
});

describe('recibir_documento', () => {
  it('la factura del libro llega como cargo con la serie, el número y el vencimiento por omisión (un mes)', async () => {
    const factura = await registrar({ serie: 'A', numero: '100' });
    expect(factura.estado, JSON.stringify(factura.cuerpo)).toBe(201);
    facturaDelLibro = factura.cuerpo.documento.id;
    const lista = await documentos();
    expect(lista.cuerpo.total).toBe(1);
    expect(lista.cuerpo.elementos[0]).toMatchObject({
      clase: 'cargo',
      serie: 'A',
      numero: '100',
      total: '1120.00',
      saldo: '1120.00',
      fechaEmision: HOY,
      clienteNombre: 'Distribuidora Quiroa',
      origen: 'libro_de_ventas',
    });
    expect(lista.cuerpo.elementos[0].vencimiento > HOY).toBe(true);
  });

  it('con días de crédito del cliente en esta empresa el vencimiento los usa, y el límite excedido es un aviso', async () => {
    const condiciones = await propietario().put(`${RUTA}/clientes/${escenario.clienteId}/condiciones-de-credito`, {
      diasDeCredito: 10,
      limiteDeCredito: '500.00',
    });
    expect(condiciones.estado, JSON.stringify(condiciones.cuerpo)).toBe(200);
    expect(condiciones.cuerpo).toMatchObject({ diasDeCredito: 10, limiteDeCredito: '500.00' });

    const factura = await registrar({ serie: 'A', numero: '101' });
    expect(factura.estado).toBe(201);
    expect(factura.cuerpo.avisos.some((aviso: string) => aviso.includes('límite de crédito'))).toBe(true);
    const lista = await documentos('&estado=vigente');
    const nueva = lista.cuerpo.elementos.find((fila: { numero: string }) => fila.numero === '101');
    expect(nueva.vencimiento).toBe(sumarDias(HOY, 10));
  });

  it('la nota de crédito llega como abono sin vencimiento, ligada a su factura', async () => {
    const lista = await documentos();
    const factura = lista.cuerpo.elementos.find((fila: { numero: string }) => fila.numero === '100');
    const nota = await registrar({
      tipo: 'nota_de_credito',
      serie: 'N',
      numero: '1',
      documentoAfectadoId: facturaDelLibro,
      lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: '112.00' }],
    });
    expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);
    const abonos = await documentos('&clase=abono');
    expect(abonos.cuerpo.elementos[0]).toMatchObject({ clase: 'abono', vencimiento: null, total: '112.00' });
    expect(abonos.cuerpo.elementos[0].documentoAfectadoId).toBe(factura.id);
  });
});

describe('condiciones de crédito por empresa', () => {
  it('vaciar el límite lo deja sin límite y se audita con las condiciones de antes y de después', async () => {
    const ruta = `${RUTA}/clientes/${escenario.clienteId}/condiciones-de-credito`;
    const cambio = await propietario().put(ruta, { limiteDeCredito: null });
    expect(cambio.cuerpo).toMatchObject({ diasDeCredito: 10, limiteDeCredito: null });
    const [auditado] = await auditoriaDe('corregir', escenario.clienteId);
    expect(auditado).toBeDefined();
    expect((await propietario().get(ruta)).cuerpo.mesesPorOmision).toBe(1);
  });

  it('rechaza días fuera de rango y pide el permiso propio', async () => {
    const ruta = `${RUTA}/clientes/${escenario.clienteId}/condiciones-de-credito`;
    expect((await propietario().put(ruta, { diasDeCredito: 400 })).estado).toBe(400);
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Lector',
      apellidos: 'Cartera',
      permisos: ['cuentas-por-cobrar.documentos.ver'],
    });
    expect((await lector.get(ruta)).estado).toBe(200);
    expect((await lector.put(ruta, { diasDeCredito: 5 })).estado).toBe(403);
  });
});

describe('vencimiento y contraseña del cliente', () => {
  it('cambia el vencimiento, lo audita y no permite uno anterior a la emisión', async () => {
    const [cargo] = (await documentos('&clase=cargo')).cuerpo.elementos;
    const nuevo = sumarDias(HOY, 45);
    const cambio = await propietario().put(`${RUTA}/documentos/${cargo.id}/vencimiento`, { vencimiento: nuevo });
    expect(cambio.cuerpo.documento.vencimiento).toBe(nuevo);
    const [auditado] = await auditoriaDe('corregir', cargo.id);
    expect(auditado!.anterior).toMatchObject({ vencimientoNuevo: nuevo });
    const antes = await propietario().put(`${RUTA}/documentos/${cargo.id}/vencimiento`, {
      vencimiento: sumarDias(HOY, -1),
    });
    expect(antes.cuerpo.error.codigo).toBe('vencimiento_invalido');
  });

  it('anota la contraseña en varias facturas a la vez y no se la da a un abono', async () => {
    const cargos = (await documentos('&clase=cargo')).cuerpo.elementos as Array<{ id: string }>;
    const abono = (await documentos('&clase=abono')).cuerpo.elementos[0];
    const contrasena = { numero: 'C-900', fecha: HOY, fechaProbableDePago: sumarDias(HOY, 20) };
    const anotada = await propietario().put(`${RUTA}/documentos/contrasena-del-cliente`, {
      documentoIds: cargos.map(({ id }) => id),
      ...contrasena,
    });
    expect(anotada.cuerpo.map((fila: { contrasenaDelCliente: string }) => fila.contrasenaDelCliente)).toEqual(
      cargos.map(() => 'C-900'),
    );
    const aUnAbono = await propietario().put(`${RUTA}/documentos/contrasena-del-cliente`, {
      documentoIds: [abono.id],
      ...contrasena,
    });
    expect(aUnAbono.cuerpo.error.codigo).toBe('documento_no_editable');
  });
});
