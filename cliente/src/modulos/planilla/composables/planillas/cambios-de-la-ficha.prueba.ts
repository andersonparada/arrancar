import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CambioDeLaFicha } from '../../servicios/planillas.api';
import {
  esCambioDeDinero,
  fraseDeLaUltimaAprobada,
  ordenarCambios,
  textoDelCambio,
  textoParaVerLosCambios,
} from './cambios-de-la-ficha';

const cambio = (papel: CambioDeLaFicha['papel'], en: string) => ({ papel, en }) as CambioDeLaFicha;

describe('cambios de la ficha', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('cuentas y salarios cuentan como cambios de dinero', () => {
    expect(esCambioDeDinero(cambio('cambio_de_cuenta', ''))).toBe(true);
    expect(esCambioDeDinero(cambio('calculo', ''))).toBe(false);
  });

  it('ordena primero lo que mueve dinero y luego lo más reciente', () => {
    const orden = ordenarCambios([
      cambio('novedad', '2026-12-03'),
      cambio('cambio_de_salario', '2026-12-01'),
      cambio('trabajadores', '2026-12-05'),
    ]);
    expect(orden.map((c) => c.papel)).toEqual(['cambio_de_salario', 'trabajadores', 'novedad']);
  });

  it('dice de qué día anotado y de qué precio se trata', () => {
    const dia = { cuadrilla: 'Carga', fecha: '2026-12-15', personas: 30 };
    const anotado = textoDelCambio({ ...cambio('dia_de_cuadrilla', ''), dia });
    const precio = textoDelCambio({
      ...cambio('precio_de_labor', ''),
      precio: { labor: 'Corte', fecha: '2026-12-15' },
    });

    expect(anotado.sujeto).toBe('Carga');
    expect(anotado.accion).toContain('30 persona(s)');
    expect(precio).toMatchObject({ sujeto: 'Corte', accion: expect.stringContaining('Puso el precio') });
  });

  it('no repite el punto cuando la hora ya lo trae', () => {
    expect(fraseDeLaUltimaAprobada('24/12/2026 12:36 a. m.')).toBe('Aprobada el 24/12/2026 12:36 a. m.');
    expect(fraseDeLaUltimaAprobada('24/12/2026 00:36')).toBe('Aprobada el 24/12/2026 00:36.');
  });

  it('la lista plegada dice cuántos cambios hay y cuántos mueven dinero', () => {
    const cambios = [cambio('cambio_de_cuenta', ''), cambio('novedad', ''), cambio('calculo', '')];

    expect(textoParaVerLosCambios(cambios)).toBe('Ver los 3 cambios (1 mueve dinero)');
    expect(textoParaVerLosCambios([cambio('novedad', '')])).toBe('Ver el cambio');
  });
});

describe('el sábado corto en los cambios de la ficha', () => {
  const dia = { cuadrilla: 'Corte', fecha: '2026-03-07', personas: 15 };
  const accion = (extra: { jornadaNormal?: number; todosPidieronSalir?: boolean }) =>
    textoDelCambio({ dia: { ...dia, ...extra }, papel: 'dia_de_cuadrilla' } as CambioDeLaFicha).accion;

  it('dice cuántos quedaron con la jornada normal, o que todos pidieron salir antes', () => {
    expect(accion({ jornadaNormal: 15 })).toContain('Jornada normal corta: 15 persona(s)');
    expect(accion({ jornadaNormal: 0, todosPidieronSalir: true })).toContain('todos pidieron salir antes');
    expect(accion({})).not.toContain('Jornada normal');
  });
});
