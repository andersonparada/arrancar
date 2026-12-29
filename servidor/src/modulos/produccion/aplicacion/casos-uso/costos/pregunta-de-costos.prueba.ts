import { describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ConsultarPreguntaDeCostos } from './consultar-pregunta-de-costos.js';
import { ContestarPreguntaDeCostos } from './contestar-pregunta-de-costos.js';

const OPERADOR = { cuentaId: 'c', empresaId: 'e', usuarioId: 'u', esSuperacceso: false };

function preparar(llevaContabilidad = true, contestada = false) {
  const guardadas: boolean[] = [];
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    pregunta: {
      llevaContabilidad: async () => llevaContabilidad,
      contestada: async () => contestada || guardadas.length > 0,
      bloquear: async () => undefined,
      guardar: async (_operador: unknown, incluir: boolean) => void guardadas.push(incluir),
    },
  };
  return {
    guardadas,
    consultar: new ConsultarPreguntaDeCostos(dependencias),
    contestar: new ContestarPreguntaDeCostos(dependencias),
  };
}

describe('la pregunta inicial de sueldos y gas', () => {
  it('se pregunta mientras nadie conteste, y la respuesta se guarda una sola vez', async () => {
    const { consultar, contestar, guardadas } = preparar();
    expect(await consultar.ejecutar(OPERADOR)).toEqual({ preguntar: true });

    await contestar.ejecutar(OPERADOR, { incluir: false });

    expect(guardadas).toEqual([false]);
    expect(await consultar.ejecutar(OPERADOR)).toEqual({ preguntar: false });
    await expect(contestar.ejecutar(OPERADOR, { incluir: true })).rejects.toMatchObject({
      codigo: 'pregunta_ya_contestada',
    });
  });

  it.each([
    ['sin contabilidad', false, false],
    ['ya contestada', true, true],
  ])('%s no se pregunta ni se admite respuesta', async (_caso, lleva, contestada) => {
    const { consultar, contestar, guardadas } = preparar(lleva, contestada);

    expect(await consultar.ejecutar(OPERADOR)).toEqual({ preguntar: false });
    await expect(contestar.ejecutar(OPERADOR, { incluir: true })).rejects.toMatchObject({
      codigo: 'pregunta_ya_contestada',
    });
    expect(guardadas).toEqual([]);
  });
});
