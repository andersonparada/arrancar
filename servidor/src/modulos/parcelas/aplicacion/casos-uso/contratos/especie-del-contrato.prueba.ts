import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { armarCasosDeContratos, contrato, operador } from './armar-contratos.soporte.js';

const ESPECIE = {
  formaDeRenta: 'especie_cantidad',
  montoPorPeriodo: null,
  moneda: null,
  montoIncluyeIva: null,
  cantidadPorPeriodo: '10',
  unidadDeEspecie: 'quintal',
  producto: 'maíz',
} as const;

async function armar() {
  const escenario = await armarCasosDeContratos();
  const articuloId = randomUUID();
  escenario.referencias.articulos.add(articuloId);
  const registrado = await escenario.casos.registrar.ejecutar(
    operador,
    contrato(escenario.base, { ...ESPECIE, articuloId }),
  );
  return { ...escenario, articuloId, contratoId: registrado.id };
}

describe('el artículo y la unidad que el contrato ya tenía', () => {
  it('se conservan al editar con Inventarios apagado o con el artículo inactivo', async () => {
    const e = await armar();
    e.referencias.articulos.clear();
    e.dependencias.modulosActivos = { activosPara: async () => new Set() };

    const editado = await e.casos.editar.ejecutar(operador, {
      contratoId: e.contratoId,
      solicitud: contrato(e.base, { ...ESPECIE, articuloId: e.articuloId }),
    });

    expect(editado.id).toBe(e.contratoId);
    expect(e.contratos.registros.get(e.contratoId)!.instantanea().articuloId).toBe(e.articuloId);
  });

  it('cambiarlo con Inventarios apagado pide activarlo; con él, el nuevo debe estar activo', async () => {
    const e = await armar();
    const cambiar = () =>
      e.casos.editar.ejecutar(operador, {
        contratoId: e.contratoId,
        solicitud: contrato(e.base, { ...ESPECIE, articuloId: randomUUID() }),
      });

    await expect(cambiar()).rejects.toMatchObject({ codigo: 'eleccion_de_inventarios_invalida' });
    e.dependencias.modulosActivos = { activosPara: async () => new Set() };
    await expect(cambiar()).rejects.toMatchObject({ codigo: 'requiere_inventarios' });
  });
});
