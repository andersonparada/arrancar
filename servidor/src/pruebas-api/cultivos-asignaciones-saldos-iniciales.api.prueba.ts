/**
 * Cultivos no ofrece ni acepta la línea que Inventarios descartó porque ya está en los saldos iniciales (INV-5d); la
 * descartada como gasto se asigna como siempre.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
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
import { crearReferencias } from './inventarios.soporte.js';
import { crearArticulo, crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { RUTA_POR_RECIBIR } from './soporte/escenario-de-recepciones.js';
import { METODO } from './soporte/escenario-de-saldos-de-inventario.js';

const entorno = usarEntornoApi();
const ANTERIOR = { fechaEmision: '2025-12-20', fechaRecepcion: '2025-12-20' };
let e: EscenarioDeAsignaciones;
let conceptoId: string;

const propietario = () => propietarioDe(e);
const porAsignar = async () =>
  ((await propietario().get(RUTA_POR_ASIGNAR)).cuerpo.lineas as { lineaId: string }[]).map((l) => l.lineaId);

async function descartada(causa: string | undefined, cambios: Record<string, unknown> = {}) {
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

const porReporte = async (clave: string) => {
  const respuesta = await propietario().get(`/api/cultivos/reportes/${clave}?desde=2025-12-01&hasta=2026-11-30`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const secciones = respuesta.cuerpo.secciones as { clave: string; filas: unknown[] }[];
  return JSON.stringify(secciones.find((seccion) => seccion.clave === 'sin-asignar')!.filas);
};

/** Cierra enero de 2026 en Inventarios, con una entrada de ese mes. */
async function cerrarEneroEnInventarios(): Promise<void> {
  const referencias = await crearReferencias(propietario());
  const bodegaId = await crearBodega(propietario());
  const articuloId = await crearArticulo(propietario(), referencias);
  const renglones = [{ articuloId, cantidad: '10', costoTotal: '100.00' }];
  const metodo = await propietario().post(METODO, { metodo: 'promedio_ponderado' });
  expect(metodo.estado, JSON.stringify(metodo.cuerpo)).toBe(200);
  const ingreso = await entrada(propietario(), { bodegaId, fecha: '2026-01-15', renglones });
  expect(ingreso.estado, JSON.stringify(ingreso.cuerpo)).toBe(201);
  const cierre = await cerrarMes(propietario(), '2026-01-01');
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
}

/** En un ciclo y en la bolsa común: rechazada con su motivo. */
async function seRechaza(lineaId: string, cicloId: string): Promise<void> {
  for (const destino of [{ cicloId }, { localidadId: e.siembras.localidadId }]) {
    const respuesta = await asignar(lineaId, destino);
    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('linea_no_asignable');
    expect(respuesta.cuerpo.error.mensaje).toContain('ya está en los saldos iniciales');
  }
}

describe('línea descartada en «Por recibir» de Inventarios', () => {
  it('ya en los saldos iniciales: ni se ofrece, ni sale en los reportes, ni se acepta, con el mes cerrado o no', async () => {
    const enEnero = { fechaEmision: '2026-01-10', fechaRecepcion: '2026-01-10' };
    const posterior = await descartada('saldos_iniciales', { ...enEnero, numero: 'CONTADA1' });
    const anterior = await descartada('saldos_iniciales', { ...ANTERIOR, numero: 'CONTADA2' });
    await registrarFactura(e, { ...enEnero, numero: 'SINASIGNAR1' });
    await registrarFactura(e, { ...ANTERIOR, numero: 'SINASIGNAR2' });
    const cicloId = await nuevoCicloDe(e);

    const revisar = async () => {
      const ofrecidas = await porAsignar();
      for (const lineaId of [posterior, anterior]) {
        expect(ofrecidas).not.toContain(lineaId);
        await seRechaza(lineaId, cicloId);
      }
      for (const clave of ['cultivos-en-proceso', 'rentabilidad']) {
        const filas = await porReporte(clave);
        expect(filas).toContain('SINASIGNAR1');
        expect(filas).toContain('SINASIGNAR2');
        expect(filas).not.toContain('CONTADA');
      }
    };

    await revisar();
    await cerrarEneroEnInventarios();
    await revisar();
  });

  it('sin causa se ofrece y se asigna como siempre', async () => {
    const lineaId = await descartada(undefined);

    expect(await porAsignar()).toContain(lineaId);
    const asignada = await asignar(lineaId, { cicloId: await nuevoCicloDe(e) });

    expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBe(201);
  });

  it('como gasto se ofrece y se asigna, y no se devuelve a la bandeja mientras esté asignada', async () => {
    const lineaId = await descartada('gasto', ANTERIOR);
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
