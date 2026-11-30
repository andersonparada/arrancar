import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { MarcoConPartidasEnElEjercicio, MarcoInvalido } from '../../../dominio/marcos/marco.js';
import { armarDependenciasDeMarcos } from '../../../pruebas/dobles-de-estados.js';
import { CambiarMarco } from './cambiar-marco.js';
import { FijarMarcoDelEjercicio } from './fijar-marco-del-ejercicio.js';
import { ListarMarcos } from './listar-marcos.js';

const operador = operadorDePrueba();

describe('CambiarMarco', () => {
  it('crea el marco del ejercicio con la edición que le toca y sin dejar rastro de borrado', async () => {
    const { dependencias, repositorio, auditoria } = armarDependenciasDeMarcos();

    const marco = await new CambiarMarco(dependencias).ejecutar(operador, 2027, { marco: 'niif_pymes' });

    expect(marco).toMatchObject({ desdeEjercicio: 2027, marco: 'niif_pymes', edicion: '2025' });
    expect(marco.rotulo).toContain('tercera edición (2025)');
    expect(repositorio.filas).toHaveLength(1);
    expect(auditoria.entradas).toHaveLength(0);
  });

  it('una vez adoptada la edición 2025 no se vuelve a la 2015', async () => {
    const { dependencias, repositorio } = armarDependenciasDeMarcos();
    repositorio.filas = [{ desdeEjercicio: 2026, marco: 'niif_pymes', edicion: '2025' }];

    await expect(
      new CambiarMarco(dependencias).ejecutar(operador, 2026, { marco: 'niif_pymes', edicion: '2015' }),
    ).rejects.toThrow(MarcoInvalido);
    expect(repositorio.filas[0]?.edicion).toBe('2025');
  });

  it('sin elegir edición conserva la 2025 ya adoptada en vez de rechazar una 2015 no pedida', async () => {
    const { dependencias, repositorio } = armarDependenciasDeMarcos();
    repositorio.filas = [{ desdeEjercicio: 2025, marco: 'niif_pymes', edicion: '2025' }];

    const marco = await new CambiarMarco(dependencias).ejecutar(operador, 2026, { marco: 'niif_pymes' });

    expect(marco.edicion).toBe('2025');
  });

  it('toma el candado de contabilizar antes de revisar las partidas', async () => {
    const { dependencias, repositorio } = armarDependenciasDeMarcos();

    await new CambiarMarco(dependencias).ejecutar(operador, 2027, { marco: 'niif_pymes' });

    expect(repositorio.candados).toBe(1);
  });

  it('cambiar una fila que existe guarda la anterior en la auditoría (corregir)', async () => {
    const { dependencias, repositorio, auditoria } = armarDependenciasDeMarcos();
    repositorio.filas = [{ desdeEjercicio: 2027, marco: 'niif_pymes', edicion: '2025' }];

    await new CambiarMarco(dependencias).ejecutar(operador, 2027, { marco: 'base_fiscal' });

    expect(repositorio.filas).toEqual([{ desdeEjercicio: 2027, marco: 'base_fiscal', edicion: null }]);
    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({
      recurso: 'contabilidad.marcos',
      accion: 'corregir',
      anterior: { desdeEjercicio: 2027, marco: 'niif_pymes', edicion: '2025' },
    });
  });

  it('pedir lo mismo que ya rige no toca nada, ni siquiera con partidas', async () => {
    const { dependencias, repositorio, auditoria } = armarDependenciasDeMarcos();
    repositorio.filas = [{ desdeEjercicio: 2026, marco: 'base_fiscal', edicion: null }];
    repositorio.conPartidasDesde = 2026;

    await new CambiarMarco(dependencias).ejecutar(operador, 2026, { marco: 'base_fiscal' });

    expect(auditoria.entradas).toHaveLength(0);
  });

  it('no cambia con partidas contabilizadas en ese ejercicio o en uno posterior', async () => {
    const { dependencias, repositorio, auditoria } = armarDependenciasDeMarcos();
    repositorio.conPartidasDesde = 2027;

    await expect(
      new CambiarMarco(dependencias).ejecutar(operador, 2026, { marco: 'base_fiscal' }),
    ).rejects.toBeInstanceOf(MarcoConPartidasEnElEjercicio);
    expect(repositorio.filas).toHaveLength(0);
    expect(auditoria.entradas).toHaveLength(0);
  });

  it('con partidas solo en ejercicios anteriores sí cambia', async () => {
    const { dependencias, repositorio } = armarDependenciasDeMarcos();
    repositorio.conPartidasDesde = 2026;

    await new CambiarMarco(dependencias).ejecutar(operador, 2027, { marco: 'base_fiscal' });

    expect(repositorio.filas).toHaveLength(1);
  });

  it('la base fiscal no lleva edición', async () => {
    const { dependencias } = armarDependenciasDeMarcos();

    await expect(
      new CambiarMarco(dependencias).ejecutar(operador, 2026, { marco: 'base_fiscal', edicion: '2015' }),
    ).rejects.toBeInstanceOf(MarcoInvalido);
  });
});

describe('ListarMarcos', () => {
  it('trae los marcos con su rótulo y el marco por omisión de la instalación', async () => {
    const { dependencias, repositorio, configuracion } = armarDependenciasDeMarcos();
    repositorio.filas = [
      { desdeEjercicio: 2028, marco: 'niif_pymes', edicion: '2025' },
      { desdeEjercicio: 2026, marco: 'base_fiscal', edicion: null },
    ];
    configuracion.marco = 'base_fiscal';

    const lista = await new ListarMarcos(dependencias).ejecutar(operador);

    expect(lista.marcos.map((m) => m.desdeEjercicio)).toEqual([2026, 2028]);
    expect(lista.marcos[0]!.rotulo).toBe('Preparados sobre base fiscal');
    expect(lista.marcoPorOmision).toBe('base_fiscal');
  });
});

describe('FijarMarcoDelEjercicio', () => {
  it('no toca un ejercicio que ya está cubierto por una fila', async () => {
    const { dependencias, repositorio, configuracion } = armarDependenciasDeMarcos();
    repositorio.filas = [{ desdeEjercicio: 2025, marco: 'base_fiscal', edicion: null }];
    configuracion.marco = 'niif_pymes';

    await new FijarMarcoDelEjercicio(dependencias).ejecutar(operador, 2026);

    expect(repositorio.filas).toEqual([{ desdeEjercicio: 2025, marco: 'base_fiscal', edicion: null }]);
  });

  it('un cambio posterior de la variable ya no mueve el marco del ejercicio fijado', async () => {
    const { dependencias, repositorio, configuracion } = armarDependenciasDeMarcos();
    configuracion.marco = 'base_fiscal';
    await new FijarMarcoDelEjercicio(dependencias).ejecutar(operador, 2026);
    configuracion.marco = 'niif_pymes';

    expect(await repositorio.listar()).toEqual([{ desdeEjercicio: 2026, marco: 'base_fiscal', edicion: null }]);
  });
});
