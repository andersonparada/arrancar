import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiEmbargos } from '../../servicios/embargos.api';
import type { LineaDeMas } from '../../servicios/embargos-de-mas.tipos';
import type { Retencion } from '../../servicios/retenciones.tipos';
import { usarLoDeMas } from './usar-lo-de-mas';

const retenida = (lineaId: string, descuentoId: string) =>
  ({ lineaId, descuentoId, clase: 'embargo_comun' }) as Retencion;

describe('lo retenido de más en «Retenciones»', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(usarSesion(), 'puede').mockReturnValue(true);
  });
  afterEach(() => vi.restoreAllMocks());

  it('con varias órdenes hace una sola petición', async () => {
    const todas = vi
      .spyOn(apiEmbargos, 'todoLoRetenidoDeMas')
      .mockResolvedValue({ lineas: [{ lineaId: 'l2' } as LineaDeMas] });
    const porOrden = vi.spyOn(apiEmbargos, 'retenidoDeMas');
    const datos = ref({ lineas: [retenida('l1', 'd1'), retenida('l2', 'd2'), retenida('l3', 'd3')] });

    const { deMas } = usarLoDeMas(datos);
    await new Promise((listo) => setTimeout(listo));

    expect(todas).toHaveBeenCalledTimes(1);
    expect(porOrden).not.toHaveBeenCalled();
    expect(Object.keys(deMas.value)).toEqual(['l2']);
  });

  it('sin embargos en la lista no pregunta', async () => {
    const todas = vi.spyOn(apiEmbargos, 'todoLoRetenidoDeMas');

    usarLoDeMas(ref({ lineas: [] }));
    await new Promise((listo) => setTimeout(listo));

    expect(todas).not.toHaveBeenCalled();
  });
});
