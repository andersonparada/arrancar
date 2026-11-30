/**
 * La «mercadería en tránsito» del reporte semestral (V-4, INV-13): lo comprado en el libro, marcado como inventario y sin
 * recibir al corte. No es el traslado entre bodegas. Se calcula con las fechas, sin tabla nueva.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { costoAdicional } from './soporte/escenario-de-notas.js';
import { entrada } from './soporte/escenario-de-kardex.js';
import {
  RUTA_POR_RECIBIR,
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
const diasHastaHoy = (fecha: string) => Math.round((Date.now() - Date.parse(`${fecha}T12:00:00Z`)) / 86_400_000);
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
    const parcial = await emitida('2025-12-11', 'Recibida en partes', '1120.00');
    const descartada = await emitida('2025-12-11', 'Era gasto');
    const conFlete = await registrarDocumento(e, {
      fechaEmision: '2025-12-14',
      fechaRecepcion: '2025-12-14',
      lineas: [
        lineaDeInventario(e, '1120.00', { descripcion: 'Compra con flete' }),
        lineaDeInventario(e, '560.00', { descripcion: 'Flete' }),
      ],
    });
    expect(
      (await propietario().post(`${RUTA_POR_RECIBIR}/${descartada.lineaIds[0]}/descartar`, { motivo: 'Era gasto' }))
        .estado,
    ).toBe(200);
    const parte = await recibir(e, [renglonDeRecepcion(e, parcial.lineaIds[0]!, { cantidad: '2', monto: '400.00' })], {
      fecha: '2025-12-20',
    });
    expect(parte.estado, JSON.stringify(parte.cuerpo)).toBe(201);
    const compra = await recibir(
      e,
      [renglonDeRecepcion(e, conFlete.lineaIds[0]!, { cantidad: '5', monto: '1000.00' })],
      { fecha: '2025-12-15' },
    );
    expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
    const reparto = await costoAdicional(e, {
      lineaId: conFlete.lineaIds[1]!,
      entradaIds: [compra.cuerpo.documentos[0].renglones[0].movimientoId],
      monto: '500.00',
      dias: diasHastaHoy('2025-12-16'),
    });
    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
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
      ['Veterinaria El Quiroa · Recibida en partes', '600.00'],
      ['Total mercadería en tránsito (compras sin recibir)', '1600.00'],
    ]);
    expect(reporte.avisos.join(' ')).toContain('no suma al total');
  });
});
