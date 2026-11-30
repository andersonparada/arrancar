import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { FuncionesSinConfigurar, FuncionNoDisponible } from '../dominio/errores-de-funciones.js';
import { CandadoEnMemoria, FuncionesEnMemoria } from './funciones/dobles-de-funciones.soporte.js';
import { CasoDeUsoConFuncion, exento, GuardiaDeFunciones, requiere } from './guardia-de-funciones.js';

class VenderACredito extends CasoDeUsoConFuncion<void, string> {
  readonly requisito = requiere('credito');
  corridas = 0;

  protected async correr(): Promise<string> {
    this.corridas++;
    return 'vendido';
  }
}

class SoloMirar extends CasoDeUsoConFuncion<void, string> {
  readonly requisito = exento('Solo mira');

  protected async correr(): Promise<string> {
    return 'mirado';
  }
}

function armar(funciones: FuncionesEnMemoria) {
  const candado = new CandadoEnMemoria();
  const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
  return { candado, unidadDeTrabajo, guardia: new GuardiaDeFunciones({ unidadDeTrabajo, funciones, candado }) };
}

const TODO_ENCENDIDO = { caja: true, credito: true, cartera: true, controlDeExistencias: true };

describe('guardia de funciones', () => {
  it('con la función encendida toma el candado compartido, lee la fila y corre el caso de uso', async () => {
    const { guardia, candado } = armar(new FuncionesEnMemoria(TODO_ENCENDIDO));
    const caso = new VenderACredito(guardia);

    await expect(caso.ejecutar(operadorDePrueba(), undefined)).resolves.toBe('vendido');
    expect(candado.orden).toEqual(['compartido']);
  });

  it('con la función apagada rechaza con el código de esa función y no corre nada', async () => {
    const { guardia } = armar(new FuncionesEnMemoria({ ...TODO_ENCENDIDO, credito: false }));
    const caso = new VenderACredito(guardia);

    await expect(caso.ejecutar(operadorDePrueba(), undefined)).rejects.toMatchObject({
      codigo: 'credito_no_disponible',
    });
    expect(caso.corridas).toBe(0);
  });

  it('cada función apagada tiene su propio código', () => {
    const codigos = (['caja', 'credito', 'cartera', 'controlDeExistencias'] as const).map(
      (funcion) => new FuncionNoDisponible(funcion).codigo,
    );

    expect(codigos).toEqual([
      'caja_no_disponible',
      'credito_no_disponible',
      'cartera_no_disponible',
      'requiere_inventarios',
    ]);
  });

  it('sin la fila de funciones falla cerrado: nunca asume un valor', async () => {
    const { guardia } = armar(new FuncionesEnMemoria(null));

    await expect(new VenderACredito(guardia).ejecutar(operadorDePrueba(), undefined)).rejects.toBeInstanceOf(
      FuncionesSinConfigurar,
    );
  });

  it('un caso de uso exento no toma el candado ni mira la fila', async () => {
    const { guardia, candado } = armar(new FuncionesEnMemoria(null));

    await expect(new SoloMirar(guardia).ejecutar(operadorDePrueba(), undefined)).resolves.toBe('mirado');
    expect(candado.orden).toEqual([]);
  });

  it('abre la unidad de trabajo con el contexto del operador', async () => {
    const { guardia, unidadDeTrabajo } = armar(new FuncionesEnMemoria(TODO_ENCENDIDO));
    const operador = operadorDePrueba();

    await new SoloMirar(guardia).ejecutar(operador, undefined);

    expect(unidadDeTrabajo.contextos).toEqual([operador]);
  });

  it('una exención sin razón no se puede declarar', () => {
    expect(() => exento('  ')).toThrow('razón');
  });
});
