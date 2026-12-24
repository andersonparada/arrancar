/**
 * El artículo que propone «Por recibir»: el que ese proveedor entregó con la misma descripción o, si no, el que se
 * llama como dice la factura. Nunca «el último» solo por concepto y proveedor (DEMO-6i, 2C1).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import {
  lineaDeInventario,
  porRecibir,
  prepararRecepciones,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let llave: string;

/** Registra una compra de una línea con esa descripción y devuelve lo que la bandeja le propone. */
async function compra(descripcion: string | null) {
  const { lineaIds } = await registrarDocumento(e, {
    lineas: [lineaDeInventario(e, '1120.00', { descripcion })],
  });
  const linea = (await porRecibir(e)).find((l) => l.lineaId === lineaIds[0])!;
  return { lineaId: lineaIds[0]!, sugerido: linea.articuloSugeridoId as string | null };
}

const articuloLlamado = (nombre: string, codigo: string) =>
  crearArticulo(e.cuenta.propietario, e.referencias, { nombre, codigo });

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'sugerido');
  llave = await articuloLlamado('Llave de chorro', 'LLAVE');
  const { lineaId } = await compra('Grifería  de media');
  const respuesta = await recibir(e, [
    renglonDeRecepcion(e, lineaId, { cantidad: '10', monto: '1000.00', articuloId: llave }),
  ]);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
});

describe('el artículo sugerido al recibir', () => {
  it('con la misma descripción (sin mirar mayúsculas ni espacios) propone lo recibido la vez anterior', async () => {
    expect((await compra(' grifería de MEDIA ')).sugerido).toBe(llave);
  });

  it('con otra descripción no propone lo último del concepto y el proveedor', async () => {
    expect((await compra('Cemento (saco)')).sugerido).toBeNull();
    expect((await compra(null)).sugerido).toBeNull();
  });

  it('si no lo había traído, propone el artículo que se llama como la línea', async () => {
    const cemento = await articuloLlamado('Cemento (saco)', 'CEM');

    expect((await compra('cemento  (saco)')).sugerido).toBe(cemento);
  });

  it('un artículo inactivo no se propone, aunque se llame como la línea', async () => {
    await crearArticulo(e.cuenta.propietario, e.referencias, {
      nombre: 'Foco ahorrador',
      codigo: 'FOCO',
      activo: false,
    });

    expect((await compra('Foco ahorrador')).sugerido).toBeNull();
  });
});
