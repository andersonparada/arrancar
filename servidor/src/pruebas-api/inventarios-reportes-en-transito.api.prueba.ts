/**
 * La «mercadería en tránsito» del reporte semestral (V-4, INV-13): lo comprado en el libro, marcado como inventario y sin
 * recibir al corte. No es el traslado entre bodegas. Se calcula con las fechas, sin tabla nueva.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { entrada } from './soporte/escenario-de-kardex.js';
import {
  lineaDeInventario,
  prepararRecepciones,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
const SEMESTRAL = '/api/inventarios/reportes/semestral?anio=2025&semestre=2';
let e: EscenarioDeRecepciones;

const propietario = () => e.cuenta.propietario;
const emitida = (fecha: string, descripcion: string, total = '1120.00') =>
  registrarDocumento(e, {
    fechaEmision: fecha,
    fechaRecepcion: fecha,
    lineas: [lineaDeInventario(e, total, { descripcion })],
  });

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'reportetransito');
  await entrada(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2025-11-05',
    renglones: [{ articuloId: e.articuloId, cantidad: '10', costoTotal: '50.00' }],
  });
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('mercadería en tránsito del reporte semestral', () => {
  it('cuenta lo comprado hasta el corte y sin recibir; no cuenta lo recibido, lo posterior ni lo descartado', async () => {
    await emitida('2025-12-10', 'Importación en camino');
    const recibida = await emitida('2025-12-12', 'Ya recibida');
    await emitida('2026-01-05', 'Emitida después del corte');
    const recepcion = await recibir(
      e,
      [renglonDeRecepcion(e, recibida.lineaIds[0]!, { cantidad: '5', monto: '1000.00' })],
      { fecha: '2025-12-20' },
    );
    expect(recepcion.estado, JSON.stringify(recepcion.cuerpo)).toBe(201);
    expect((await cerrarMes(propietario(), '2025-11-01')).estado).toBe(200);
    expect((await cerrarMes(propietario(), '2025-12-01')).estado).toBe(200);

    const reporte = (await propietario().get(SEMESTRAL)).cuerpo;

    const enTransito = reporte.filas.filter((f: any) => f.grupo === 'Mercadería en tránsito (compras sin recibir)');
    expect(enTransito.map((f: any) => [f.celdas.articulo, f.celdas.valor])).toEqual([
      ['Veterinaria El Quiroa · Importación en camino', '1000.00'],
      ['Total mercadería en tránsito (compras sin recibir)', '1000.00'],
    ]);
    expect(reporte.avisos.join(' ')).toContain('no suma al total');
  });
});
