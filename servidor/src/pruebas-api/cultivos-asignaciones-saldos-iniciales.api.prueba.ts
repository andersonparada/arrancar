/**
 * Cultivos no ofrece ni acepta la línea que Inventarios descartó porque ya está en los saldos iniciales (INV-5d); la
 * descartada como gasto se asigna como siempre.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarFactura,
  RUTA_DE_ASIGNACIONES,
  RUTA_POR_ASIGNAR,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_POR_RECIBIR } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let conceptoId: string;

const propietario = () => propietarioDe(e);
const porAsignar = async () =>
  ((await propietario().get(RUTA_POR_ASIGNAR)).cuerpo.lineas as { lineaId: string }[]).map((l) => l.lineaId);

async function descartada(causa: string, cambios: Record<string, unknown> = {}) {
  const lineas = [{ conceptoId, total: '1120.00', esInventario: true, descripcion: 'Abono' }];
  const { lineaId } = await registrarFactura(e, { lineas, ...cambios });
  const respuesta = await propietario().post(`${RUTA_POR_RECIBIR}/${lineaId}/descartar`, { motivo: 'x', causa });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return lineaId;
}

const asignar = async (lineaId: string, destino: { cicloId: string } | { localidadId: string }) =>
  propietario().post(RUTA_DE_ASIGNACIONES, {
    ...cuerpoDeAsignacion(e, { origen: 'linea_de_compra', origenId: lineaId, monto: '100.00' }),
    ...destino,
  });

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'asignacionsaldos', ['bancos', 'inventarios']);
  await fijarElInicioDeLaEmpresa(e.siembras.cuenta, '2026-01-01');
  const concepto = await propietario().post('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Abonos', tipoPorOmision: 'bien', esProductoAgropecuario: false, esActivoFijo: false },
    ...{ esInventario: true, activo: true },
  });
  expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
  conceptoId = concepto.cuerpo.id;
});

describe('línea descartada en «Por recibir» de Inventarios', () => {
  it('ya en los saldos iniciales: no sale en «Por asignar» ni se acepta en un ciclo o en la bolsa', async () => {
    const lineaId = await descartada('saldos_iniciales');
    const cicloId = await nuevoCicloDe(e);

    expect(await porAsignar()).not.toContain(lineaId);
    for (const destino of [{ cicloId }, { localidadId: e.siembras.localidadId }]) {
      const respuesta = await asignar(lineaId, destino);
      expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('linea_no_asignable');
      expect(respuesta.cuerpo.error.mensaje).toContain('ya está en los saldos iniciales');
    }
  });

  it('como gasto se ofrece y se asigna, y no se devuelve a la bandeja mientras esté asignada', async () => {
    const anterior = { fechaEmision: '2025-12-20', fechaRecepcion: '2025-12-20' };
    const lineaId = await descartada('gasto', anterior);
    // Cultivos aún no carga gastos anteriores al inicio (CU-5f): se adelanta la fecha para asignarla.
    await comoPropietario("update empresas.cargas_iniciales set fecha_de_inicio = '2025-12-01' where empresa_id = $1", [
      e.siembras.cuenta.empresaId,
    ]);
    expect(await porAsignar()).toContain(lineaId);

    const asignada = await asignar(lineaId, { cicloId: await nuevoCicloDe(e) });
    const devuelta = await propietario().post(`${RUTA_POR_RECIBIR}/${lineaId}/devolver`, {});

    expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBe(201);
    expect(devuelta.estado).toBeGreaterThanOrEqual(400);
  });
});
