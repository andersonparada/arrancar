import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoDuplicado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { VariedadEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { VariedadInvalida } from '../../../dominio/variedad.js';
import { VariedadesEnMemoria } from '../../../pruebas/dobles-de-variedades.js';
import { ActualizarVariedad } from './actualizar-variedad.js';
import { CrearVariedad } from './crear-variedad.js';
import { EliminarVariedad } from './eliminar-variedad.js';
import { ListarVariedades } from './listar-variedades.js';

const operador = operadorDePrueba();
const cultivoId = randomUUID();

let auditoria: AuditoriaEnMemoria;
let registrosActuales: VariedadesEnMemoria;
let casos: ReturnType<typeof casosDeUso>;

function casosDeUso() {
  const registros = new VariedadesEnMemoria([cultivoId]);
  registrosActuales = registros;
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarVariedades(dependencias),
    crear: new CrearVariedad(dependencias),
    actualizar: new ActualizarVariedad(dependencias),
    eliminar: new EliminarVariedad(dependencias),
  };
}

beforeEach(() => {
  casos = casosDeUso();
});

describe('variedades de un cultivo', () => {
  it('se registran y salen en la lista del cultivo', async () => {
    const creada = await casos.crear.ejecutar(operador, { cultivoId, solicitud: { nombre: 'Burley', activo: true } });

    expect(await casos.listar.ejecutar(operador, cultivoId)).toEqual([creada]);
  });

  it('no se registran en un cultivo que no existe', async () => {
    const creacion = casos.crear.ejecutar(operador, {
      cultivoId: randomUUID(),
      solicitud: { nombre: 'Burley', activo: true },
    });

    await expect(creacion).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('el nombre es obligatorio y no se repite dentro del cultivo', async () => {
    await casos.crear.ejecutar(operador, { cultivoId, solicitud: { nombre: 'Burley', activo: true } });

    await expect(
      casos.crear.ejecutar(operador, { cultivoId, solicitud: { nombre: ' ', activo: true } }),
    ).rejects.toBeInstanceOf(VariedadInvalida);
    await expect(
      casos.crear.ejecutar(operador, { cultivoId, solicitud: { nombre: 'burley', activo: true } }),
    ).rejects.toBeInstanceOf(RecursoDuplicado);
  });

  it('al inactivarla queda en la auditoría y al reactivarla también', async () => {
    const { id } = await casos.crear.ejecutar(operador, { cultivoId, solicitud: { nombre: 'Burley', activo: true } });

    await casos.actualizar.ejecutar(operador, {
      cultivoId,
      variedadId: id,
      solicitud: { nombre: 'Burley', activo: false },
    });
    await casos.actualizar.ejecutar(operador, {
      cultivoId,
      variedadId: id,
      solicitud: { nombre: 'Burley', activo: true },
    });

    expect(auditoria.entradas.map((entrada) => entrada.accion)).toEqual(['inactivar', 'reactivar']);
    expect(auditoria.entradas[0]?.recurso).toBe('cultivos.variedades');
  });

  it('cambiar solo el nombre no deja rastro', async () => {
    const { id } = await casos.crear.ejecutar(operador, { cultivoId, solicitud: { nombre: 'Burley', activo: true } });

    await casos.actualizar.ejecutar(operador, {
      cultivoId,
      variedadId: id,
      solicitud: { nombre: 'Burley 21', activo: true },
    });

    expect(auditoria.entradas).toEqual([]);
  });

  it('una variedad no se edita desde otro cultivo', async () => {
    const { id } = await casos.crear.ejecutar(operador, { cultivoId, solicitud: { nombre: 'Burley', activo: true } });

    const edicion = casos.actualizar.ejecutar(operador, {
      cultivoId: randomUUID(),
      variedadId: id,
      solicitud: { nombre: 'Burley', activo: false },
    });

    await expect(edicion).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('se elimina y deja su rastro en la auditoría', async () => {
    const { id } = await casos.crear.ejecutar(operador, { cultivoId, solicitud: { nombre: 'Burley', activo: true } });

    await casos.eliminar.ejecutar(operador, { cultivoId, variedadId: id });

    expect(await casos.listar.ejecutar(operador, cultivoId)).toEqual([]);
    expect(auditoria.entradas.map((entrada) => entrada.accion)).toEqual(['eliminar']);
    expect(auditoria.entradas[0]?.anterior).toMatchObject({ id, nombre: 'Burley' });
  });

  it('no se elimina si otros registros la usan', async () => {
    const { id } = await casos.crear.ejecutar(operador, { cultivoId, solicitud: { nombre: 'Burley', activo: true } });
    registrosActuales.marcarEnUso(id);

    await expect(casos.eliminar.ejecutar(operador, { cultivoId, variedadId: id })).rejects.toThrow(VariedadEnUso);

    expect(await casos.listar.ejecutar(operador, cultivoId)).toHaveLength(1);
    expect(auditoria.entradas).toEqual([]);
  });

  it('no se elimina desde otro cultivo', async () => {
    const { id } = await casos.crear.ejecutar(operador, { cultivoId, solicitud: { nombre: 'Burley', activo: true } });

    const eliminacion = casos.eliminar.ejecutar(operador, { cultivoId: randomUUID(), variedadId: id });

    await expect(eliminacion).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });
});
