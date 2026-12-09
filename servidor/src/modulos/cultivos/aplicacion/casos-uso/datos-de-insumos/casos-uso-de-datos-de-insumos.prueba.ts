import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DatosDeInsumoInvalidos, type DatosDeInsumo } from '../../../dominio/datos-de-insumo.js';
import { DatosDeInsumosEnMemoria } from '../../../pruebas/dobles-de-datos-de-insumos.js';
import { GuardarDatosDeInsumo } from './guardar-datos-de-insumo.js';
import { ListarDatosDeInsumos } from './listar-datos-de-insumos.js';

const operador = operadorDePrueba();

const datos = (cambios: Partial<DatosDeInsumo> = {}): DatosDeInsumo => ({
  articuloId: 'a',
  ingredienteActivo: 'Glifosato',
  registro: 'MAGA-123',
  diasDeCarencia: 15,
  diasDeReingreso: 1,
  categoriaToxicologica: 'iii',
  dosisPorHectarea: '2.5',
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let casos: ReturnType<typeof casosDeUso>;

function casosDeUso() {
  const registros = new DatosDeInsumosEnMemoria(['a']);
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return { listar: new ListarDatosDeInsumos(dependencias), guardar: new GuardarDatosDeInsumo(dependencias) };
}

beforeEach(() => {
  casos = casosDeUso();
});

describe('datos de insumos', () => {
  it('se registran y salen en la lista', async () => {
    const guardado = await casos.guardar.ejecutar(operador, datos());

    expect(await casos.listar.ejecutar(operador)).toEqual([guardado]);
  });

  it('la primera vez no deja rastro', async () => {
    await casos.guardar.ejecutar(operador, datos());

    expect(auditoria.entradas).toEqual([]);
  });

  it('cambiar la carencia de un insumo que ya tenía datos deja constancia con el antes y el después', async () => {
    await casos.guardar.ejecutar(operador, datos());

    await casos.guardar.ejecutar(operador, datos({ diasDeCarencia: 7 }));

    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({
      accion: 'corregir',
      recurso: 'cultivos.datos-de-insumos',
      registroId: 'a',
    });
  });

  it('guardar los mismos datos no deja constancia', async () => {
    await casos.guardar.ejecutar(operador, datos());
    await casos.guardar.ejecutar(operador, datos());

    expect(auditoria.entradas).toEqual([]);
  });

  it('un artículo que no existe responde que no existe', async () => {
    await expect(casos.guardar.ejecutar(operador, datos({ articuloId: 'zzz' }))).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });

  it('rechaza una carencia fuera de rango', async () => {
    await expect(casos.guardar.ejecutar(operador, datos({ diasDeCarencia: 400 }))).rejects.toBeInstanceOf(
      DatosDeInsumoInvalidos,
    );
  });
});
