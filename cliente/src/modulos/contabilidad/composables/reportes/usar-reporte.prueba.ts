import { describe, expect, it, vi } from 'vitest';
import { usarReporte } from './usar-reporte';

const sinErrores = (): Record<string, string> => ({});

describe('usarReporte', () => {
  it('no pide nada mientras los filtros tengan problemas', async () => {
    const traer = vi.fn();
    const r = usarReporte({ x: '' }, { validar: () => ({ x: 'Falta x.' }), traer });
    await r.generar();
    expect(traer).not.toHaveBeenCalled();
    expect(r.errores.value).toEqual({ x: 'Falta x.' });
    expect(r.reporte.value).toBeNull();
  });

  it('trae el reporte y recuerda los filtros usados', async () => {
    const filtros = { x: 'a' };
    const r = usarReporte(filtros, { validar: sinErrores, traer: async () => 7 });
    await r.generar();
    filtros.x = 'b';
    expect(r.reporte.value).toBe(7);
    expect(r.usados.value).toEqual({ x: 'a' });
    expect(r.cargando.value).toBe(false);
  });

  it('«ver más» une la página siguiente con los filtros ya usados', async () => {
    const traer = vi.fn(async (_f: object, pagina: number) => [pagina]);
    const filtros = { x: 'a' };
    const r = usarReporte(filtros, { validar: sinErrores, traer, unir: (a, b) => [...a, ...b] });
    await r.generar();
    filtros.x = 'otro';
    await r.verMas();
    expect(r.reporte.value).toEqual([1, 2]);
    expect(traer).toHaveBeenLastCalledWith({ x: 'a' }, 2);
  });

  it('un fallo deja el mensaje y conserva lo que ya se veía', async () => {
    let falla = false;
    const traer = async (): Promise<number> => {
      if (falla) throw new Error('Sin conexión');
      return 1;
    };
    const r = usarReporte({}, { validar: sinErrores, traer });
    await r.generar();
    falla = true;
    await r.generar();
    expect(r.error.value).toBe('Sin conexión');
    expect(r.reporte.value).toBe(1);
  });

  it('descarta la respuesta de una petición superada', async () => {
    const respuestas: Array<(v: number) => void> = [];
    const traer = (): Promise<number> => new Promise((resolver) => respuestas.push(resolver));
    const r = usarReporte({}, { validar: sinErrores, traer });
    const primera = r.generar();
    const segunda = r.generar();
    respuestas[1]?.(2);
    respuestas[0]?.(1);
    await Promise.all([primera, segunda]);
    expect(r.reporte.value).toBe(2);
  });

  it('una petición superada no hace avanzar la página', async () => {
    const respuestas: Array<(v: number[]) => void> = [];
    const traer = vi.fn(
      (_f: object, _p: number): Promise<number[]> => new Promise((resolver) => respuestas.push(resolver)),
    );
    const r = usarReporte({}, { validar: sinErrores, traer, unir: (a, b) => [...a, ...b] });
    const primera = r.generar();
    const segunda = r.generar();
    respuestas[1]?.([1]);
    respuestas[0]?.([9]);
    await Promise.all([primera, segunda]);
    const mas = r.verMas();
    respuestas[2]?.([2]);
    await mas;
    expect(traer).toHaveBeenLastCalledWith({}, 2);
    expect(r.reporte.value).toEqual([1, 2]);
  });

  it('un «ver reporte» fallido no desfasa la página: «ver más» pide la siguiente de lo que se ve', async () => {
    let falla = false;
    const traer = vi.fn(async (_f: object, pagina: number) => {
      if (falla && pagina === 1) throw new Error('Sin conexión');
      return [pagina];
    });
    const r = usarReporte({}, { validar: sinErrores, traer, unir: (a, b) => [...a, ...b] });
    await r.generar();
    await r.verMas();
    falla = true;
    await r.generar();
    falla = false;
    await r.verMas();
    expect(traer).toHaveBeenLastCalledWith({}, 3);
    expect(r.reporte.value).toEqual([1, 2, 3]);
  });

  it('un «ver más» fallido se reintenta con la misma página', async () => {
    let falla = false;
    const traer = vi.fn(async (_f: object, pagina: number) => {
      if (falla && pagina === 2) throw new Error('Sin conexión');
      return [pagina];
    });
    const r = usarReporte({}, { validar: sinErrores, traer, unir: (a, b) => [...a, ...b] });
    await r.generar();
    falla = true;
    await r.verMas();
    falla = false;
    await r.verMas();
    expect(traer).toHaveBeenLastCalledWith({}, 2);
    expect(r.reporte.value).toEqual([1, 2]);
  });
});
