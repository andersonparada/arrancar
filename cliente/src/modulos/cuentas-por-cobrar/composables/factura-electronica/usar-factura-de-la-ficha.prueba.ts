import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiFacturaElectronica, type FacturaElectronica } from '../../servicios/factura-electronica.api';
import type { Venta } from '../../servicios/ventas.api';
import { usarFacturaDeLaFicha } from './usar-factura-de-la-ficha';

const AVISO = 'La factura sale en un mes distinto al de la venta.';
const facturaCon = (corregir: boolean) =>
  ({ acciones: { corregir, emitirConFechaDeHoy: true, anular: true } }) as FacturaElectronica;

describe('volver a pedir la factura desde la ficha', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
    vi.spyOn(apiFacturaElectronica, 'corregir').mockResolvedValue({ avisos: [AVISO] } as Venta);
  });

  it('la rechazada pasado el plazo abre la corrección en vez de repetirla igual', async () => {
    const ficha = usarFacturaDeLaFicha('v1', async () => {});

    await ficha.emitirConFechaDeHoy(facturaCon(true));

    expect(ficha.corrigiendo.value).toBe(true);
    expect(apiFacturaElectronica.corregir).not.toHaveBeenCalled();
  });

  it('sin rechazo se pide con la fecha de hoy y muestra los avisos del servidor', async () => {
    const info = vi.spyOn(usarAvisos(), 'info');
    const ficha = usarFacturaDeLaFicha('v1', async () => {});

    await ficha.emitirConFechaDeHoy(facturaCon(false));

    expect(apiFacturaElectronica.corregir).toHaveBeenCalledWith('v1', { conFechaDeHoy: true });
    expect(info).toHaveBeenCalledWith(AVISO);
  });
});
