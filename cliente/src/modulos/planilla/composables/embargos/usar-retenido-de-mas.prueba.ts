import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiEmbargos, type ResumenDeResoluciones } from '../../servicios/embargos.api';
import type { LineaDeMas } from '../../servicios/embargos-de-mas.tipos';
import { usarRetenidoDeMas } from './usar-retenido-de-mas';

const linea = {
  lineaId: 'l1',
  periodoDesde: '2026-11-01',
  periodoHasta: '2026-11-30',
  causa: 'sobre_el_limite',
  impedimento: null,
  retenido: '2500.00',
  correcto: '2100.00',
  deMas: '400.00',
  devolvible: '400.00',
  entregadoDeMas: '0.00',
} as LineaDeMas;

const resumen = (pendientes: ResumenDeResoluciones['pendientes'] = []) =>
  ({ resoluciones: [], pendientes }) as unknown as ResumenDeResoluciones;

describe('pedir la devolución de lo retenido de más', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(apiEmbargos, 'retenidoDeMas').mockResolvedValue({ lineas: [linea] });
    vi.spyOn(apiEmbargos, 'resoluciones').mockResolvedValue(resumen());
  });
  afterEach(() => vi.restoreAllMocks());

  it('envía la causa sin monto, después de confirmar, y avisa a quien lo abrió', async () => {
    const pedir = vi.spyOn(apiEmbargos, 'solicitarDevolucionDeMas').mockResolvedValue({});
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
    const alCambiar = vi.fn(async () => {});
    const pantalla = usarRetenidoDeMas({ alCambiar });
    await pantalla.abrir({ descuentoId: 'd1', persona: 'Berta' });
    const grupo = pantalla.grupos.value[0]!;

    pantalla.empezar(grupo, []);
    Object.assign(pantalla.edicion.value!, { documentoDeRespaldo: 'Oficio 1', motivo: 'La cuota pasó del límite' });
    await pantalla.solicitar(grupo);

    expect(pedir).toHaveBeenCalledWith('d1', {
      causa: 'sobre_el_limite',
      resolucionId: null,
      documentoDeRespaldo: 'Oficio 1',
      motivo: 'La cuota pasó del límite',
    });
    expect(alCambiar).toHaveBeenCalled();
    expect(pantalla.edicion.value).toBeNull();
  });

  it('con una solicitud pendiente lo dice y no ofrece pedir otra', async () => {
    vi.spyOn(apiEmbargos, 'resoluciones').mockResolvedValue(
      resumen([{ id: 'a1', tipo: 'devolver_de_mas', monto: '400.00', solicitadaEn: '2026-12-01' }]),
    );
    const pantalla = usarRetenidoDeMas();

    await pantalla.abrir({ descuentoId: 'd1', persona: 'Berta' });

    expect(pantalla.pedida.value).toBe(true);
  });
});
