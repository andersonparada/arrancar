import { beforeEach, describe, expect, it } from 'vitest';
import { ProductoSinArticulo } from '../../../dominio/errores-de-sanidad.js';
import {
  ARTICULO_DEL_PRODUCTO,
  escenario,
  operador,
  solicitudDeAplicacion,
  type EscenarioDeSanidad,
} from '../../../pruebas/escenario-de-sanidad.js';
import type { SolicitudDeAplicacion } from '../../dto/aplicacion-sanitaria.dto.js';

let e: EscenarioDeSanidad;

const BODEGA = crypto.randomUUID();
const descarga = { bodegaId: BODEGA, cantidad: '2.5', conceptoDeGastoId: null };

const solicitud = (cambios: Partial<SolicitudDeAplicacion> = {}) =>
  solicitudDeAplicacion(e.conArticuloId, e.vaca, { descarga, ...cambios });

beforeEach(async () => {
  e = await escenario();
});

describe('aplicar un producto descargando inventario', () => {
  it('saca el artículo del producto de la bodega y deja la salida en la aplicación', async () => {
    const { aplicacion } = await e.registrar.ejecutar(operador, solicitud());

    expect(e.inventario.salidas).toHaveLength(1);
    expect(e.inventario.salidas[0]).toMatchObject({
      origenId: aplicacion.id,
      articuloId: ARTICULO_DEL_PRODUCTO,
      bodegaId: BODEGA,
      cantidad: '2.5',
      fecha: '2026-11-20',
      localidadId: 'finca',
    });
    expect(aplicacion.documentoDeInventarioId).toBe(e.inventario.salidas[0]!.documentoId);
  });

  it('sin descarga solo registra: no toca el inventario', async () => {
    const { aplicacion } = await e.registrar.ejecutar(operador, solicitud({ descarga: null }));

    expect(e.inventario.salidas).toEqual([]);
    expect(aplicacion.documentoDeInventarioId).toBeNull();
  });

  it('un producto sin artículo ligado no se descarga y no se guarda nada', async () => {
    await expect(e.registrar.ejecutar(operador, solicitud({ productoId: e.ivermectinaId }))).rejects.toThrow(
      ProductoSinArticulo,
    );
    expect(e.aplicaciones.cantidad).toBe(0);
  });

  it('si Inventarios rechaza la salida, el error pasa (la transacción deshace la aplicación)', async () => {
    e.inventario.fallar = new Error('Sin existencia');

    await expect(e.registrar.ejecutar(operador, solicitud())).rejects.toThrow('Sin existencia');
  });

  it('repetir la solicitud con la misma clave de captura no descarga dos veces', async () => {
    const claveDeCaptura = crypto.randomUUID();

    await e.registrar.ejecutar(operador, solicitud({ claveDeCaptura }));
    const repetida = await e.registrar.ejecutar(operador, solicitud({ claveDeCaptura }));

    expect(repetida.repetido).toBe(true);
    expect(e.inventario.salidas).toHaveLength(1);
  });

  it('la serie descarga cada fila', async () => {
    const fila = (animalId: string) => {
      const { jornadaId: _jornadaId, ...resto } = solicitud({ animalId });
      return resto;
    };

    await e.registrarEnSerie.ejecutar(operador, { jornadaId: null, aplicaciones: [fila(e.vaca), fila(e.otra)] });

    expect(e.inventario.salidas).toHaveLength(2);
  });
});

describe('anular una aplicación que descargó', () => {
  it('anula también su salida de bodega, con el mismo motivo', async () => {
    const { aplicacion } = await e.registrar.ejecutar(operador, solicitud());

    await e.anular.ejecutar(operador, { aplicacionId: aplicacion.id, solicitud: { motivo: 'Se equivocó de vaca' } });

    expect(e.inventario.anuladas).toEqual([{ origenId: aplicacion.id, motivo: 'Se equivocó de vaca' }]);
  });

  it('una que no descargó no llega a Inventarios', async () => {
    const { aplicacion } = await e.registrar.ejecutar(operador, solicitud({ descarga: null }));

    await expect(
      e.anular.ejecutar(operador, { aplicacionId: aplicacion.id, solicitud: { motivo: 'Se equivocó de vaca' } }),
    ).rejects.toThrow();
    expect(e.inventario.anuladas).toEqual([]);
  });
});
