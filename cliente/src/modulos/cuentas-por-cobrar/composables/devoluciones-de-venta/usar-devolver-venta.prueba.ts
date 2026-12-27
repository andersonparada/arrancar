import { createPinia, setActivePinia } from 'pinia';
import { effectScope } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import {
  apiDevolucionesDeVenta,
  type DatosParaDevolver,
  type DevolucionDeVenta,
} from '../../servicios/devoluciones-de-venta.api';
import { apiVentas, type Venta } from '../../servicios/ventas.api';
import { usarDevolverVenta } from './usar-devolver-venta';

const DATOS: DatosParaDevolver = {
  ...{ ventaId: 'v1', clase: 'control', numeroImpreso: 'CV-1', fecha: '2026-02-01', nombreDelCliente: 'Juan' },
  ...{
    total: '20.00',
    deudaDeLaVenta: '0.00',
    retenido: '0.00',
    maximoPorDevolver: '1120.00',
    destinosPosibles: ['entregar'],
    pagadaConCheque: false,
  },
  ...{ plazoVencido: false, montoSinAutorizacion: '0.00' },
  lineas: [
    {
      ...{ lineaId: 'l1', lineaDeComboId: null, descripcion: 'Refresco', tipo: 'articulo', porDescargar: false },
      ...{ vendida: '2.0000', devuelta: '0.0000', porDevolver: '2.0000', total: '20.00', devuelto: '0.00' },
      salidas: [],
    },
  ],
  entrega: {
    ...{ deTurno: false, turno: null, mediosDelPago: ['efe'], bancos: null },
    medios: [{ id: 'efe', nombre: 'Efectivo', esEfectivo: true, esCheque: false }],
  },
};

const pideOtraPersona = () => new ErrorApi(422, { codigo: 'autorizacion_requerida', mensaje: 'Pida a otra persona.' });

async function armar() {
  vi.spyOn(apiVentas, 'obtener').mockResolvedValue({ id: 'v1', cajaId: 'c1' } as Venta);
  vi.spyOn(apiDevolucionesDeVenta, 'datos').mockResolvedValue(DATOS);
  const pantalla = effectScope().run(() => usarDevolverVenta('v1'))!;
  await pantalla.cargar();
  Object.assign(pantalla.edicion.value!, { cantidades: { l1: '1' }, motivo: 'Sobró' });
  return pantalla;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.restoreAllMocks();
});

describe('devolver una venta', () => {
  it('confirma, pide a otra persona cuando el servidor lo dice y repite con su autorización', async () => {
    const registrar = vi
      .spyOn(apiDevolucionesDeVenta, 'registrar')
      .mockRejectedValueOnce(pideOtraPersona())
      .mockResolvedValueOnce({ id: 'd1' } as DevolucionDeVenta);
    const pantalla = await armar();
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
    const pedir = vi.spyOn(pantalla.autorizacion, 'pedir').mockResolvedValue('a1');

    expect(await pantalla.devolver()).toEqual({ id: 'd1' });

    expect(pedir.mock.calls[0]![0]).toMatchObject({ accion: 'devolver_venta', cajaId: 'c1' });
    expect(registrar.mock.calls[1]![1]).toMatchObject({ autorizacionId: 'a1', recibidoPor: 'Juan' });
    expect(registrar.mock.calls[1]![1].claveDeIdempotencia).toBe(registrar.mock.calls[0]![1].claveDeIdempotencia);
  });

  it('con algo sin llenar no confirma ni manda nada', async () => {
    const registrar = vi.spyOn(apiDevolucionesDeVenta, 'registrar');
    const pantalla = await armar();
    pantalla.edicion.value!.motivo = '';
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar');

    expect(await pantalla.devolver()).toBeNull();

    expect(pantalla.errores.value.motivo).toBeTruthy();
    expect(confirmar).not.toHaveBeenCalled();
    expect(registrar).not.toHaveBeenCalled();
  });

  it('«Vuelve todo» llena las cantidades y lo marca como la venta entera', async () => {
    const pantalla = await armar();

    pantalla.devolverTodo();

    expect(pantalla.reparto.value?.total).toBe(2000);
    expect(pantalla.todaLaVenta.value).toBe(true);
  });
});
