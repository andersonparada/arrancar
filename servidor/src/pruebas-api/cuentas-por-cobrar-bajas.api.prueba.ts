/**
 * CXC-1: las bajas que llegan de Libro de ventas (anular y eliminar un documento ya recibido) y la cartera apagada
 * (§24.8-A, VU-P5): una factura nueva no entra, pero una nota sobre una factura que ya estaba siempre se registra.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { ManejadorDuplicadoParaLaOrden } from '../modulos/core/mediador/aplicacion/errores.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const RUTA = '/api/cuentas-por-cobrar/documentos';
const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;

const propietario = () => escenario.cuenta.propietario;
const registrar = (cambios: Record<string, unknown> = {}) =>
  propietario().post(RUTA_LIBRO, documentoDeVentaDePrueba(escenario, cambios));
const documentos = (consulta = '') =>
  propietario().get(`${RUTA}?clienteId=${escenario.clienteId}&estado=todos${consulta}`);
const interruptor = (encendida: boolean) =>
  comoPropietario(
    'update cuentas_por_cobrar.funciones_de_empresa set cartera = $1, credito = credito and $1 where empresa_id = $2',
    [encendida, escenario.cuenta.empresaId],
  );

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
  escenario = await prepararEscenarioDeVentas(entorno, 'carterabajas', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
  ]);
});

describe('bajas desde Libro de ventas', () => {
  it('anular un documento sin cobros anula su cargo y lo audita con cómo estaba', async () => {
    const factura = await registrar({ serie: 'B', numero: '1' });
    const anulada = await propietario().post(`${RUTA_LIBRO}/${factura.cuerpo.documento.id}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Se capturó dos veces',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const [cargo] = (await documentos()).cuerpo.elementos;
    expect(cargo.estado).toBe('anulado');
    const [auditado] = await comoPropietario<{ anterior: { estado: string; total: string }; motivo: string }>(
      "select anterior, motivo from core.auditoria where recurso = 'cuentas-por-cobrar.documentos' and accion = 'anular' and registro_id = $1",
      [cargo.id],
    );
    expect(auditado).toMatchObject({
      anterior: { estado: 'vigente', total: '1120.00' },
      motivo: 'Se capturó dos veces',
    });
  });

  it('eliminar un documento que ya está en la cartera se rechaza: solo se anula', async () => {
    const factura = await registrar({ serie: 'B', numero: '2' });
    const eliminada = await propietario().delete(`${RUTA_LIBRO}/${factura.cuerpo.documento.id}`);
    expect(eliminada.cuerpo.error.codigo).toBe('documento_en_cartera');
    expect((await propietario().get(`${RUTA_LIBRO}/${factura.cuerpo.documento.id}`)).estado).toBe(200);
  });

  it('un cargo con cobros aplicados rechaza la anulación y el documento queda vigente en los dos módulos', async () => {
    const factura = await registrar({ serie: 'B', numero: '3' });
    const [cargo] = (await documentos('&conSaldo=true')).cuerpo.elementos.filter(
      (fila: { numero: string }) => fila.numero === '3',
    );
    await comoPropietario(
      `insert into cuentas_por_cobrar.cobros (empresa_id, cuenta_id, cliente_id, numero, anio_de_numero, clase_de_recibo, forma, fecha, monto)
       values ($1, $2, $3, 9001, 0, 'cobro', 'saldo_inicial', current_date, 10)`,
      [escenario.cuenta.empresaId, escenario.cuenta.cuentaId, escenario.clienteId],
    );
    const [cobro] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.cobros where numero = 9001 and empresa_id = $1',
      [escenario.cuenta.empresaId],
    );
    await comoPropietario(
      `insert into cuentas_por_cobrar.aplicaciones_de_cobros (empresa_id, cobro_id, cargo_id, cliente_id, monto, fecha)
       values ($1, $2, $3, $4, 10, current_date)`,
      [escenario.cuenta.empresaId, cobro!.id, cargo.id, escenario.clienteId],
    );
    const anulada = await propietario().post(`${RUTA_LIBRO}/${factura.cuerpo.documento.id}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Prueba',
    });
    expect(anulada.cuerpo.error.codigo).toBe('cargo_con_movimientos');
    expect((await propietario().get(`${RUTA}/${cargo.id}`)).cuerpo.estado).toBe('vigente');
  });
});

describe('con la cartera apagada', () => {
  it('una factura nueva no entra a la cartera, pero la nota sobre una que ya estaba sí, con la alerta', async () => {
    const factura = await registrar({ serie: 'C', numero: '1' });
    const antes = (await documentos()).cuerpo.total;
    await interruptor(false);

    const nueva = await registrar({ serie: 'C', numero: '2' });
    expect(nueva.estado, JSON.stringify(nueva.cuerpo)).toBe(201);
    expect(nueva.cuerpo.documento.destino).toBeNull();

    const nota = await registrar({
      tipo: 'nota_de_credito',
      serie: 'NC',
      numero: '1',
      documentoAfectadoId: factura.cuerpo.documento.id,
      lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: '112.00' }],
    });
    await interruptor(true);
    expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);
    expect(nota.cuerpo.avisos).toContain('Hay saldo a favor: encienda la cartera para devolverlo o aplicarlo.');
    expect((await documentos()).cuerpo.total).toBe(antes + 1);
  });
});
