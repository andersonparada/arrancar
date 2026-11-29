import { describe, expect, it, vi } from 'vitest';
import { armarBajas, solicitudDeBaja } from '../../../pruebas/escenario-de-bajas.soporte.js';

describe('RegistradorDeBajas: orden de los candados', () => {
  it('bloquea el activo antes de tomar el correlativo de bajas, igual que al poner en uso', async () => {
    const e = armarBajas();
    const orden: string[] = [];
    const activo = await e.activoEnUso();
    const bloquear = e.activos.buscarBloqueando.bind(e.activos);
    vi.spyOn(e.activos, 'buscarBloqueando').mockImplementation(async (ids) => {
      orden.push('activo');
      return bloquear(ids);
    });
    vi.spyOn(e.dependencias.correlativos, 'siguiente').mockImplementation(async () => {
      orden.push('correlativo');
      return { numero: 1, anio: 2027 };
    });

    await e.darDeBaja(solicitudDeBaja(activo));

    expect(orden.slice(0, 2)).toEqual(['activo', 'correlativo']);
  });
});
