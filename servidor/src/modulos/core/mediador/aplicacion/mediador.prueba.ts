import { beforeEach, describe, expect, it, vi } from 'vitest';
import { operadorDePrueba } from '../../compartido/pruebas/dobles-compartidos.js';
import { ManejadorDuplicadoParaLaOrden, ManejadorDuplicadoParaLaPregunta, ModuloNoDisponible } from './errores.js';
import { Mediador } from './mediador.js';
import type { ModulosActivosDeLaCuenta } from './puertos/modulos-activos-de-la-cuenta.js';

declare module '../../contratos/mediador.contratos.js' {
  interface OrdenesEntreModulos {
    'prueba.sumar': { datos: { a: number; b: number }; respuesta: number };
  }
  interface AvisosEntreModulos {
    'prueba.avisar': { mensaje: string };
  }
  interface PreguntasEntreModulos {
    'prueba.opinar': { datos: { tema: string }; respuesta: string | null };
  }
}

class ModulosActivosEnMemoria implements ModulosActivosDeLaCuenta {
  constructor(private readonly activos: ReadonlySet<string>) {}

  async activosPara(): Promise<ReadonlySet<string>> {
    return this.activos;
  }
}

class FalloProvocado extends Error {}

function mediadorCon(activos: readonly string[]): Mediador {
  return new Mediador({ modulosActivos: new ModulosActivosEnMemoria(new Set(activos)) });
}

describe('Mediador', () => {
  const operador = operadorDePrueba();

  describe('órdenes', () => {
    it('el módulo que la atiende responde', async () => {
      const mediador = mediadorCon(['calculadora']);
      mediador.atender('calculadora', 'prueba.sumar', async ({ a, b }) => a + b);

      await expect(mediador.enviar(operador, 'prueba.sumar', { a: 2, b: 3 })).resolves.toBe(5);
    });

    it('sin manejador registrado, falla con ModuloNoDisponible', async () => {
      const mediador = mediadorCon([]);

      await expect(mediador.enviar(operador, 'prueba.sumar', { a: 1, b: 1 })).rejects.toThrow(ModuloNoDisponible);
    });

    it('si el módulo que atiende no está activo en la cuenta, falla con ModuloNoDisponible', async () => {
      const mediador = mediadorCon([]);
      mediador.atender('calculadora', 'prueba.sumar', async ({ a, b }) => a + b);

      await expect(mediador.enviar(operador, 'prueba.sumar', { a: 1, b: 1 })).rejects.toThrow(ModuloNoDisponible);
    });

    it('propaga el error del manejador', async () => {
      const mediador = mediadorCon(['calculadora']);
      mediador.atender('calculadora', 'prueba.sumar', async () => {
        throw new FalloProvocado();
      });

      await expect(mediador.enviar(operador, 'prueba.sumar', { a: 1, b: 1 })).rejects.toThrow(FalloProvocado);
    });

    it('no deja registrar dos manejadores para la misma orden', () => {
      const mediador = mediadorCon(['calculadora']);
      mediador.atender('calculadora', 'prueba.sumar', async ({ a, b }) => a + b);

      expect(() => mediador.atender('otra', 'prueba.sumar', async ({ a, b }) => a + b)).toThrow(
        ManejadorDuplicadoParaLaOrden,
      );
    });
  });

  describe('avisos', () => {
    let recibidos: string[];

    beforeEach(() => {
      recibidos = [];
    });

    it('lo reciben varios módulos, en el orden en que se registraron', async () => {
      const mediador = mediadorCon(['uno', 'dos']);
      mediador.escuchar('uno', 'prueba.avisar', async ({ mensaje }) => void recibidos.push(`uno:${mensaje}`));
      mediador.escuchar('dos', 'prueba.avisar', async ({ mensaje }) => void recibidos.push(`dos:${mensaje}`));

      await mediador.avisar(operador, 'prueba.avisar', { mensaje: 'hola' });

      expect(recibidos).toEqual(['uno:hola', 'dos:hola']);
    });

    it('los de `escucharPrimero` van delante aunque se registren al final, en su orden', async () => {
      const mediador = mediadorCon(['uno', 'dos', 'tres']);
      const anota = (quien: string) => async () => void recibidos.push(quien);
      mediador.escuchar('uno', 'prueba.avisar', anota('uno'));
      mediador.escucharPrimero('dos', 'prueba.avisar', anota('dos'));
      mediador.escucharPrimero('tres', 'prueba.avisar', anota('tres'));

      await mediador.avisar(operador, 'prueba.avisar', { mensaje: 'hola' });

      expect(recibidos).toEqual(['dos', 'tres', 'uno']);
    });

    it('`escucharPrimero` no llama a un módulo inactivo y se retira como los demás', async () => {
      const mediador = mediadorCon(['uno']);
      mediador.escucharPrimero('apagado', 'prueba.avisar', async () => void recibidos.push('apagado'));
      mediador.escucharPrimero('uno', 'prueba.avisar', async () => void recibidos.push('uno'));
      await mediador.avisar(operador, 'prueba.avisar', { mensaje: 'hola' });
      mediador.retirarManejadoresDe('uno');
      await mediador.avisar(operador, 'prueba.avisar', { mensaje: 'hola' });

      expect(recibidos).toEqual(['uno']);
    });

    it('no llama a los manejadores de módulos inactivos', async () => {
      const mediador = mediadorCon(['uno']);
      mediador.escuchar('uno', 'prueba.avisar', async () => void recibidos.push('uno'));
      mediador.escuchar('dos', 'prueba.avisar', async () => void recibidos.push('dos'));

      await mediador.avisar(operador, 'prueba.avisar', { mensaje: 'hola' });

      expect(recibidos).toEqual(['uno']);
    });

    it('si un manejador rechaza el aviso, el error se propaga', async () => {
      const mediador = mediadorCon(['uno', 'dos']);
      mediador.escuchar('uno', 'prueba.avisar', async () => {
        throw new FalloProvocado();
      });
      mediador.escuchar('dos', 'prueba.avisar', async () => void recibidos.push('dos'));

      await expect(mediador.avisar(operador, 'prueba.avisar', { mensaje: 'hola' })).rejects.toThrow(FalloProvocado);
      expect(recibidos).toEqual([]);
    });
  });

  describe('retirar los manejadores de un módulo (para las pruebas)', () => {
    it('quita sus órdenes y sus avisos, deja los de los demás y permite registrar un doble', async () => {
      const mediador = mediadorCon(['calculadora', 'otro']);
      const recibidos: string[] = [];
      mediador.atender('calculadora', 'prueba.sumar', async ({ a, b }) => a + b);
      mediador.escuchar('calculadora', 'prueba.avisar', async () => void recibidos.push('calculadora'));
      mediador.escuchar('otro', 'prueba.avisar', async () => void recibidos.push('otro'));

      mediador.retirarManejadoresDe('calculadora');
      mediador.atender('calculadora', 'prueba.sumar', async ({ a, b }) => a * b);
      await mediador.avisar(operador, 'prueba.avisar', { mensaje: 'hola' });

      await expect(mediador.enviar(operador, 'prueba.sumar', { a: 2, b: 3 })).resolves.toBe(6);
      expect(recibidos).toEqual(['otro']);
    });
  });

  describe('pregunta a todos', () => {
    it('junta las respuestas en el orden de registro y omite las nulas', async () => {
      const mediador = mediadorCon(['uno', 'dos', 'tres']);
      mediador.responder('uno', 'prueba.opinar', async ({ tema }) => `uno:${tema}`);
      mediador.responder('dos', 'prueba.opinar', async () => null);
      mediador.responder('tres', 'prueba.opinar', async ({ tema }) => `tres:${tema}`);

      await expect(mediador.preguntarATodos(operador, 'prueba.opinar', { tema: 'x' })).resolves.toEqual([
        { modulo: 'uno', respuesta: 'uno:x' },
        { modulo: 'tres', respuesta: 'tres:x' },
      ]);
    });

    it('se salta los módulos inactivos', async () => {
      const mediador = mediadorCon(['uno']);
      mediador.responder('uno', 'prueba.opinar', async () => 'uno');
      mediador.responder('dos', 'prueba.opinar', async () => 'dos');

      const respuestas = await mediador.preguntarATodos(operador, 'prueba.opinar', { tema: 'x' });

      expect(respuestas.map((r) => r.modulo)).toEqual(['uno']);
    });

    it('lee los módulos de la cuenta una sola vez por pregunta', async () => {
      const modulosActivos = new ModulosActivosEnMemoria(new Set(['uno', 'dos']));
      const lecturas = vi.spyOn(modulosActivos, 'activosPara');
      const mediador = new Mediador({ modulosActivos });
      mediador.responder('uno', 'prueba.opinar', async () => 'uno');
      mediador.responder('dos', 'prueba.opinar', async () => 'dos');

      await mediador.preguntarATodos(operador, 'prueba.opinar', { tema: 'x' });

      expect(lecturas).toHaveBeenCalledOnce();
    });

    it('si nadie responde, devuelve una lista vacía', async () => {
      const mediador = mediadorCon(['uno']);

      await expect(mediador.preguntarATodos(operador, 'prueba.opinar', { tema: 'x' })).resolves.toEqual([]);
    });

    it('si uno lanza, el error se propaga', async () => {
      const mediador = mediadorCon(['uno', 'dos']);
      mediador.responder('uno', 'prueba.opinar', async () => 'uno');
      mediador.responder('dos', 'prueba.opinar', async () => {
        throw new FalloProvocado();
      });

      await expect(mediador.preguntarATodos(operador, 'prueba.opinar', { tema: 'x' })).rejects.toThrow(FalloProvocado);
    });

    it('retirar los manejadores de un módulo quita su respuesta', async () => {
      const mediador = mediadorCon(['uno', 'dos']);
      mediador.responder('uno', 'prueba.opinar', async () => 'uno');
      mediador.responder('dos', 'prueba.opinar', async () => 'dos');

      mediador.retirarManejadoresDe('uno');

      const respuestas = await mediador.preguntarATodos(operador, 'prueba.opinar', { tema: 'x' });
      expect(respuestas.map((r) => r.modulo)).toEqual(['dos']);
    });

    it('a los instalados les pregunta aunque estén apagados', async () => {
      const mediador = mediadorCon(['uno']);
      mediador.responder('uno', 'prueba.opinar', async () => 'uno');
      mediador.responder('dos', 'prueba.opinar', async () => 'dos');

      const respuestas = await mediador.preguntarATodosLosInstalados(operador, 'prueba.opinar', { tema: 'x' });

      expect(respuestas.map((r) => r.modulo)).toEqual(['uno', 'dos']);
    });

    it('un módulo no puede responder dos veces la misma pregunta', () => {
      const mediador = mediadorCon(['uno']);
      mediador.responder('uno', 'prueba.opinar', async () => 'a');

      expect(() => mediador.responder('uno', 'prueba.opinar', async () => 'b')).toThrow(
        ManejadorDuplicadoParaLaPregunta,
      );
    });
  });
});
