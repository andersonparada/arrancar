import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCaja } from '../servicios/caja.api';
import type { Arqueo, Turno } from '../servicios/tipos-de-caja';
import { cierreALaVista } from './resumen-del-cierre';
import { usarArqueoDelTurno } from './usar-arqueo-del-turno';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';

const turno = { id: 't1', cajaId: 'c1', cajaNombre: 'Mostrador', numero: 1, anioDeNumero: 0 } as Turno;

const arqueo = {
  efectivoContado: '150.00',
  chequesContados: '0.00',
  diferencia: null,
  otrosMedios: [],
  arqueadoPorNombre: 'Ana Pérez',
} as unknown as Arqueo;

describe('cerrar el turno', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
    vi.spyOn(apiCaja, 'cerrar').mockResolvedValue({ ...turno, cerradoEn: '2026-12-24T23:00:00Z' });
  });

  it('guarda el resumen, que sigue a la vista cuando la caja queda sin turno', async () => {
    const abierto = ref<Turno | null>(turno);
    const datos = {
      turno: abierto,
      catalogos: { medios: ref([]), traer: () => Promise.resolve(true) },
      recargar: () => Promise.resolve(void (abierto.value = null)),
    } as unknown as DatosDeLaCaja;
    const caja = usarArqueoDelTurno(datos);

    await caja.cerrarTurno(arqueo);

    const visto = cierreALaVista(caja.cierreReciente.value, { cajaId: 'c1', turno: abierto.value });
    expect(visto?.detalles.map((detalle) => detalle.etiqueta)).toContain('Efectivo contado');
  });
});
