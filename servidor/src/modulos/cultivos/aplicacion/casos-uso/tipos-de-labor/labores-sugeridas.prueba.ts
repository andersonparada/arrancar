import { beforeEach, describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { LaborSugeridaDesconocida, RubroDeLaborNoDisponible } from '../../../dominio/errores-de-labores-sugeridas.js';
import { RUBROS_INICIALES } from '../../../dominio/catalogos-iniciales.js';
import { TipoDeLabor } from '../../../dominio/tipo-de-labor.js';
import { TiposDeLaborEnMemoria } from '../../../pruebas/dobles-de-tipos-de-labor.js';
import type { SolicitudDeLaboresSugeridas } from '../../dto/labores-sugeridas.dto.js';
import { SinPermisoParaPonerUnidad } from '../../errores-de-costos.js';
import { AgregarLaboresSugeridas } from './agregar-labores-sugeridas.js';
import { ListarLaboresSugeridas } from './listar-labores-sugeridas.js';

const operador = operadorDePrueba();
const RUBRO = '00000000-0000-4000-8000-000000000001';
let registros: TiposDeLaborEnMemoria;
let rubrosActivos: boolean;

const dependencias = () => ({
  unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
  repositorio: registros,
  consultas: registros,
  rubros: {
    listar: async () => RUBROS_INICIALES.map((nombre, orden) => ({ id: RUBRO, nombre, orden, activo: rubrosActivos })),
  },
  siembra: { ejecutar: async () => {} },
  modulosActivos: { activosPara: async () => new Set(['cultivos']) },
});

const agregar = (cambios: Partial<SolicitudDeLaboresSugeridas>, puedeEditar = true) =>
  new AgregarLaboresSugeridas(dependencias()).ejecutar(
    operador,
    { lista: 'papaya', labores: [], unidades: [], ...cambios },
    { puedeEditar },
  );

const guardados = async () => (await registros.listar()).map(({ nombre, unidadSugerida }) => [nombre, unidadSugerida]);

beforeEach(async () => {
  registros = new TiposDeLaborEnMemoria();
  rubrosActivos = true;
  const datos = { nombre: 'Corte', rubroId: RUBRO, aplicaInsumos: false, esCosecha: true };
  await registros.agregar(
    TipoDeLabor.crear(operador.empresaId as never, { ...datos, esTransformacion: false, activo: true }),
  );
});

describe('agregar las labores de un cultivo', () => {
  it('crea lo marcado con su unidad y deja como estaba lo que ya existe', async () => {
    const resultado = await agregar({ labores: ['Ahoyado', 'Sexado', 'Corte'] });

    expect(resultado).toEqual({ creadas: ['Ahoyado', 'Sexado'], conUnidad: [] });
    expect(await guardados()).toEqual([
      ['Ahoyado', 'hoyo'],
      ['Corte', null],
      ['Sexado', null],
    ]);
  });

  it('repetirlo no duplica nada', async () => {
    await agregar({ labores: ['Sexado'] });

    expect((await agregar({ labores: ['Sexado'] })).creadas).toEqual([]);
    expect(await guardados()).toHaveLength(2);
  });

  it('pone la unidad a la que ya existe solo si se pide y puede editar', async () => {
    await expect(async () => agregar({ unidades: ['Corte'] }, false)).rejects.toThrow(SinPermisoParaPonerUnidad);

    expect((await agregar({ unidades: ['Corte'] })).conUnidad).toEqual(['Corte']);
    expect(await guardados()).toEqual([['Corte', 'caja']]);
  });

  it('rechaza lo que no está en la lista y lo que no tiene rubro activo', async () => {
    await expect(agregar({ labores: ['Capado'] })).rejects.toThrow(LaborSugeridaDesconocida);
    rubrosActivos = false;
    await expect(agregar({ labores: ['Sexado'] })).rejects.toThrow(RubroDeLaborNoDisponible);
  });

  it('las listas dicen qué hay que hacer con cada labor', async () => {
    const listas = await new ListarLaboresSugeridas(dependencias()).ejecutar(operador);

    expect(listas.map((lista) => lista.clave)).toEqual(['tabaco', 'milpa', 'papaya']);
    const corte = listas[2]!.labores.find((labor) => labor.nombre === 'Corte');
    expect(corte).toMatchObject({ estado: 'ofrecer_unidad', unidadSugerida: 'caja', marcada: false });
  });
});
