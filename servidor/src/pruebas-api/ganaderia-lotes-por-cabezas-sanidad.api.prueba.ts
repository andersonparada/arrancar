import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
const APLICACIONES = '/api/ganaderia/aplicaciones';
let productoId: string;

beforeAll(async () => {
  await e.preparar('Cabezas sanidad', 'duenocabezassanidad');
  const producto = {
    nombre: 'Antiparasitario',
    tipo: 'desparasitante',
    diasDeRetiroDeLeche: 0,
    diasDeRetiroDeCarne: 0,
  };
  const creado = await e.propietario.post('/api/ganaderia/productos-sanitarios', producto);
  productoId = creado.cuerpo.id as string;
});

const aplicar = (loteId: string, cambios: Record<string, unknown> = {}) =>
  e.propietario.post(`${LOTES}/${loteId}/aplicaciones`, {
    fecha: new Date().toISOString().slice(0, 8) + '01',
    productoId,
    cabezas: 10,
    diasDeRetiroDeCarne: 60,
    diasDeRetiroDeLeche: 0,
    via: 'agua_de_bebida',
    claveDeCaptura: randomUUID(),
    ...cambios,
  });

const enRetiro = async (): Promise<{ loteId?: string; cabezas?: number; retiroDeCarneHasta: string | null }[]> =>
  (await e.propietario.get(`${APLICACIONES}/en-retiro`)).cuerpo;

describe('sanidad de un lote por cabezas', () => {
  it('pide los días de la etiqueta, no aplica a más cabezas de las que había y no duplica el reintento', async () => {
    const lote = await e.lote();
    await e.entrada(lote);
    const sinDias = await aplicar(lote, { diasDeRetiroDeCarne: null });
    const deMas = await aplicar(lote, { cabezas: 11 });
    const clave = { claveDeCaptura: randomUUID() };

    const primera = await aplicar(lote, clave);
    const repetida = await aplicar(lote, clave);

    expect(sinDias.cuerpo.error.codigo).toBe('retiro_sin_confirmar');
    expect(deMas.cuerpo.error.codigo).toBe('saldo_de_lote_insuficiente');
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(primera.cuerpo.aplicacion).toMatchObject({ loteId: lote, cabezas: 10, animalId: null });
    expect(repetida.cuerpo).toMatchObject({ repetido: true, aplicacion: { id: primera.cuerpo.aplicacion.id } });
  });

  it('el lote sale en «En retiro» y quien recibe sus cabezas se lleva el retiro', async () => {
    const origen = await e.lote();
    const destino = await e.lote();
    await e.entrada(origen, { cabezas: 30 });
    const hecha = await aplicar(origen, { cabezas: 30 });
    const hasta = hecha.cuerpo.aplicacion.retiroDeCarneHasta as string;

    await e.propietario.post(`${LOTES}/${origen}/pasos`, {
      loteDestinoId: destino,
      fecha: new Date().toISOString().slice(0, 8) + '01',
      categoria: 'oveja',
      cabezas: 30,
      claveDeCaptura: randomUUID(),
    });

    const lista = await enRetiro();
    expect(lista).toContainEqual(expect.objectContaining({ loteId: destino, cabezas: 30, retiroDeCarneHasta: hasta }));
    expect(lista.map((fila) => fila.loteId)).not.toContain(origen);
  });

  it('la aplicación del lote se elimina como las demás', async () => {
    const lote = await e.lote();
    await e.entrada(lote);
    const id = (await aplicar(lote)).cuerpo.aplicacion.id as string;

    expect((await e.propietario.delete(`${APLICACIONES}/${id}`)).estado).toBe(204);
    expect((await enRetiro()).map((fila) => fila.loteId)).not.toContain(lote);
  });
});
