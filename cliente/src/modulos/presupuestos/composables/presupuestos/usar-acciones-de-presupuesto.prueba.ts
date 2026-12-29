import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, effectScope, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiPresupuestos, type Presupuesto } from '../../servicios/presupuestos.api';
import { seccionesDe } from './filas';
import { renglonDePrueba } from './renglon.soporte';
import { usarAccionesDePresupuesto } from './usar-acciones-de-presupuesto';
import { usarGuardados } from './usar-guardados';

const respondido = () => new Promise((listo) => setTimeout(listo));

function montar(aMedias = false) {
  const monto = ref('500.00');
  const guardados = usarGuardados();
  const acciones = effectScope().run(() =>
    usarAccionesDePresupuesto({
      presupuesto: ref({ id: 'p1', nombre: 'Año', mesInicial: '2027-01-01', meses: 1 } as Presupuesto),
      secciones: computed(() => seccionesDe([renglonDePrueba({ monto: monto.value, montoVigente: monto.value })])),
      fallo: ref(false),
      recargar: async () => {},
      esperarGuardados: guardados.esperar,
      hayAMedias: () => aMedias,
    }),
  )!;
  return { monto, guardados, acciones };
}

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

describe('«Guardar y usar»', () => {
  it('espera la casilla que se está guardando y resume lo nuevo', async () => {
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);
    const { monto, guardados, acciones } = montar();
    let terminar = () => {};
    void guardados.encolar(
      () =>
        new Promise((listo) => {
          terminar = () => {
            monto.value = '5000.00';
            listo(true);
          };
        }),
    );

    const aprobacion = acciones.aprobar();
    await respondido();
    expect(confirmar).not.toHaveBeenCalled();
    terminar();
    await aprobacion;

    expect(confirmar.mock.calls[0]![0].mensaje).toContain('5,000.00');
  });

  it('si una casilla no se guardó, no pide confirmación ni aprueba', async () => {
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar');
    const aprobar = vi.spyOn(apiPresupuestos, 'aprobar');
    const { guardados, acciones } = montar();
    void guardados.encolar(async () => false);

    await acciones.aprobar();

    expect(confirmar).not.toHaveBeenCalled();
    expect(aprobar).not.toHaveBeenCalled();
  });

  it('avisa si hay algo sin agregar en el formulario', async () => {
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);

    await montar(true).acciones.aprobar();

    expect(confirmar.mock.calls[0]![0].mensaje).toContain('no se ha guardado');
  });
});
