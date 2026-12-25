import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiPlanillas, type Planilla } from '../../servicios/planillas.api';
import { usarAprobacion } from './usar-ventanas-de-planilla';

const DETALLE = 'La mano de obra de «Tabaco» quedó en variación de producción porque la siembra ya estaba cerrada';

const planilla = { id: 'p1', numero: 11, anio: 2026 } as Planilla;

describe('aprobar una planilla', () => {
  beforeEach(() => setActivePinia(createPinia()));
  afterEach(() => vi.restoreAllMocks());

  it('muestra lo que la aprobación avisa y refresca la ficha', async () => {
    const aprobada = { ...planilla, advertencias: [{ codigo: 'mano_de_obra_a_variacion', detalle: DETALLE }] };
    vi.spyOn(apiPlanillas, 'aprobar').mockResolvedValue(aprobada);
    const info = vi.spyOn(usarAvisos(), 'info');
    const recargar = vi.fn(async () => {});
    const ventana = usarAprobacion(ref(planilla), { cambios: ref(null), jornadas: ref(null) }, recargar);
    ventana.abrir();

    await ventana.guardar();

    expect(info).toHaveBeenCalledWith(DETALLE);
    expect(recargar).toHaveBeenCalledOnce();
  });
});
