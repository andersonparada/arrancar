import { beforeEach, describe, expect, it } from 'vitest';
import { TrasladoNoPropuesto } from '../../../dominio/errores-de-inventario.js';
import { inventarioCerrado } from '../../../pruebas/inventario-cerrado.soporte.js';
import {
  armarTraslados,
  LOCALIDAD_NORTE,
  LOCALIDAD_SUR,
  solicitudDeTraslado,
  type EscenarioDeTraslados,
} from '../../../pruebas/escenario-de-traslados.soporte.js';

let e: EscenarioDeTraslados;

beforeEach(() => {
  e = armarTraslados();
});

describe('Traslado propuesto por un inventario', () => {
  it('lleva al activo hallado en otra localidad y deja el traslado ligado al inventario', async () => {
    const tractor = await e.activo({ enUso: true, datos: { cantidad: 1 } });
    const inventarioId = await inventarioCerrado(e.inventarios, [
      { activo: tractor, resultado: 'en_otra_ubicacion', localidadEncontradaId: LOCALIDAD_SUR },
    ]);

    await e.trasladar(solicitudDeTraslado([tractor], { localidadId: LOCALIDAD_SUR, inventarioId }));

    expect(tractor.instantanea().localidadId).toBe(LOCALIDAD_SUR);
    const ligados = e.traslados.filas.flatMap((fila) => fila.traslado?.instantanea().inventarioId ?? []);
    expect(ligados).toEqual([inventarioId]);
  });

  it('rechaza un destino distinto del que el inventario propone y un activo que no propone', async () => {
    const movido = await e.activo({ enUso: true, datos: { cantidad: 1 } });
    const otro = await e.activo({ enUso: true, datos: { cantidad: 1 } });
    const inventarioId = await inventarioCerrado(e.inventarios, [
      { activo: movido, resultado: 'en_otra_ubicacion', localidadEncontradaId: LOCALIDAD_SUR },
      { activo: otro, resultado: 'encontrado' },
    ]);

    await expect(
      e.trasladar(solicitudDeTraslado([movido], { localidadId: LOCALIDAD_NORTE, inventarioId })),
    ).rejects.toBeInstanceOf(TrasladoNoPropuesto);
    await expect(
      e.trasladar(solicitudDeTraslado([otro], { localidadId: LOCALIDAD_SUR, inventarioId })),
    ).rejects.toBeInstanceOf(TrasladoNoPropuesto);
  });
});
