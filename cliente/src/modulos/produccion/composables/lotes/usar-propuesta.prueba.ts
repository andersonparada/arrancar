import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiLotes, type PropuestaDeLote } from '../../servicios/lotes.api';
import { conCantidad, loteNuevo, type EdicionDeLote } from './edicion-de-lote';
import { usarGuardadoDeLote } from './usar-guardado-de-lote';
import { usarPropuesta } from './usar-propuesta';

const PROPUESTA: PropuestaDeLote = {
  ...{ recetaId: 'r', fecha: '2026-12-28', preparada: '100.0000', rendimiento: '100.0000', unidadNombre: 'Unidad' },
  preparacion: null,
  ingredientes: [
    {
      renglonId: 'f',
      nombre: 'Fresa',
      opciones: [
        {
          ...{ articuloId: 'fresa', articuloNombre: 'Fresa', cantidad: '75.0000', principal: true },
          ...{ unidadId: 'lb', unidadNombre: 'Libra' },
        },
      ],
    },
  ],
  gastos: null,
  ...{ pideCodigoDeLote: false, llevaVencimiento: false, venceEl: null },
};
const SIN_VERSION = new ErrorApi(422, { codigo: 'receta_sin_version_en_la_fecha', mensaje: 'Sin versión ese día.' });

async function montar() {
  const proponer = vi.spyOn(apiLotes, 'proponer').mockResolvedValue(PROPUESTA);
  const anotar = vi.spyOn(apiLotes, 'anotar');
  const inicial = { ...loteNuevo('c', '2026-12-28'), recetaId: 'r', producida: '98' };
  const edicion = ref<EdicionDeLote>({ ...inicial, bodegaDeInsumosId: 'b', bodegaDeProductoId: 'b' });
  const usado = effectScope().run(() => {
    const traida = usarPropuesta(edicion);
    return { ...traida, ...usarGuardadoDeLote({ edicion, ...traida }) };
  })!;
  await usado.actualizar();
  const cambiar = (datos: Partial<EdicionDeLote>) => (edicion.value = { ...edicion.value, ...datos });
  const sacar = (cantidad: string) => cambiar({ filas: [conCantidad(edicion.value.filas[0]!, cantidad)] });
  return { ...usado, edicion, cambiar, sacar, proponer, anotar };
}

const preguntar = () =>
  new ErrorApi(422, {
    codigo: 'falta_explicar_la_diferencia',
    mensaje: 'Falta explicar.',
    detalles: { ingredientes: [{ renglonId: 'f', nombre: 'Fresa' }], rendimiento: false },
  });

describe('la propuesta de «Hice un lote»', () => {
  beforeEach(() => setActivePinia(createPinia()));
  afterEach(() => vi.restoreAllMocks());

  it('si falla conserva lo escrito, marca la fecha y no guarda', async () => {
    const lote = await montar();
    lote.sacar('80');
    lote.proponer.mockRejectedValue(SIN_VERSION);
    lote.cambiar({ fecha: '2026-12-27' });

    await lote.guardar();

    expect(lote.propuesta.value).toEqual(PROPUESTA);
    expect(lote.edicion.value.filas[0]!.cantidad).toBe('80');
    expect(lote.errorDeFecha.value).toBe('Sin versión ese día.');
    expect(lote.errores.value).toEqual({});
    expect(lote.anotar).not.toHaveBeenCalled();
  });

  it('al volver a una fecha buena se quita el error', async () => {
    const lote = await montar();
    lote.proponer.mockRejectedValue(new Error('Sin conexión.'));
    lote.cambiar({ fecha: '2026-12-27' });
    await lote.actualizar();
    expect([lote.errorDePropuesta.value, lote.errorDeFecha.value]).toEqual(['Sin conexión.', null]);

    lote.cambiar({ fecha: '2026-12-28' });
    await lote.actualizar();

    expect(lote.errorDePropuesta.value).toBeNull();
    expect(lote.alDia()).toBe(true);
  });

  it('el mismo pedido en camino no se repite', async () => {
    const lote = await montar();
    lote.cambiar({ fecha: '2026-12-27' });

    await Promise.all([lote.actualizar(), lote.actualizar()]);

    expect(lote.proponer).toHaveBeenCalledTimes(2);
    expect(lote.alDia()).toBe(true);
  });

  it('corregir la cantidad en la lista quita la pregunta y deja guardar', async () => {
    const lote = await montar();
    lote.sacar('90');
    lote.anotar.mockRejectedValueOnce(preguntar()).mockResolvedValue({} as never);
    await lote.guardar();
    await lote.guardar();
    expect(lote.errores.value.preguntas).toBeDefined();

    lote.sacar('75');
    await nextTick();
    await nextTick();

    expect(lote.preguntas.value).toBeNull();
    expect(lote.errores.value).toEqual({});
    await lote.guardar();
    expect(lote.anotar).toHaveBeenCalledTimes(2);
  });

  it('«Anoté mal» quita la pregunta aunque la cantidad no cambie', async () => {
    const lote = await montar();
    lote.anotar.mockRejectedValueOnce(preguntar());
    await lote.guardar();

    lote.quitarPregunta('f');

    expect(lote.preguntas.value).toBeNull();
  });
});
