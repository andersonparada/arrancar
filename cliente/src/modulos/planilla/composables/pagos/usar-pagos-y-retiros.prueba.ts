import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import type { Retiro } from '../../servicios/pagos.tipos';

vi.mock('../../servicios/pagos.api', () => ({ apiPagos: { listar: vi.fn().mockResolvedValue([]) } }));
vi.mock('../../servicios/retiros.api', () => ({ apiRetiros: { listar: vi.fn().mockResolvedValue([]) } }));
vi.mock('./usar-medios-de-pago', () => ({ usarMediosDePago: () => ({}) }));
vi.mock('./usar-custodios', () => ({ usarCustodios: () => ({}) }));
vi.mock('./usar-permisos-de-pagos', () => ({ usarPermisosDePagos: () => ({}) }));
const capturado: { alRegistrar?: (retiro: Retiro) => Promise<void> } = {};
vi.mock('./usar-retiro-nuevo', () => ({
  usarRetiroNuevo: (_catalogos: unknown, alRegistrar: (retiro: Retiro) => Promise<void>) => {
    capturado.alRegistrar = alRegistrar;
    return {};
  },
}));

const { usarPagosYRetiros } = await import('./usar-pagos-y-retiros');

describe('usarPagosYRetiros', () => {
  it('guarda los avisos del retiro recién abierto y permite cerrarlos', async () => {
    setActivePinia(createPinia());
    const datos = usarPagosYRetiros();
    const aviso = { codigo: 'retiro_con_separacion_estricta', detalle: 'x' };
    await capturado.alRegistrar!({ avisos: [aviso] } as Retiro);
    expect(datos.avisosDelRetiro.value).toEqual([aviso]);
    datos.cerrarAvisosDelRetiro();
    expect(datos.avisosDelRetiro.value).toEqual([]);
  });
});
