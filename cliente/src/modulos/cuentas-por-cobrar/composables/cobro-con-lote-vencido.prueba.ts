import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiAutorizaciones } from '../servicios/autorizaciones.api';
import { apiVentas } from '../servicios/ventas.api';
import { CobroEnCurso } from './cobro-en-curso';
import type { LineaDelCarrito } from './edicion-de-venta';
import { autorizacionQueYaNoSirve } from './reglas-del-mostrador';

vi.mock('../servicios/autorizaciones.api', () => ({ apiAutorizaciones: { solicitar: vi.fn() } }));
vi.mock('../servicios/ventas.api', () => ({ apiVentas: { registrar: vi.fn() } }));

const linea: LineaDelCarrito = {
  productoId: 'p1',
  nombre: 'Queso',
  precioEnCentavos: 1000,
  cantidad: '2',
  lotes: [{ productoId: 'p1', modo: 'de_uno', reparto: { 'l-viejo': '1' }, fueraDeLista: false }],
  descuento: null,
};
const cobroNuevo = () =>
  new CobroEnCurso({
    cajaId: () => 'c1',
    formaId: () => 'f1',
    esDirecta: () => false,
    lineas: () => [linea],
    totales: () => ({ subtotal: 2000, descuento: 0, total: 2000 }),
  });
const credenciales = { usuario: 'jefe', contrasena: 'x', motivo: 'otro' as const, motivoTexto: ' para los cerdos ' };

describe('cobrar con un lote vencido', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(apiVentas.registrar)
      .mockReset()
      .mockResolvedValue({} as never);
    vi.mocked(apiAutorizaciones.solicitar)
      .mockReset()
      .mockResolvedValue({ autorizacionId: 'a1', autorizadaPor: 'jefe', autoaprobada: false, expiraEn: '' });
  });

  it('pide la autorización de lo que se va a vender, con el motivo y sin monto ni huella propios', async () => {
    const cobro = cobroNuevo();
    await cobro.registrar({ pagos: [], motivo: null, motivoTexto: '', clienteId: 'cli1' });
    const clave = vi.mocked(apiVentas.registrar).mock.calls[0]![0].claveDeIdempotencia;
    await cobro.autorizarLoteVencido(credenciales);

    const solicitud = vi.mocked(apiAutorizaciones.solicitar).mock.calls[0]![0];
    expect(solicitud).not.toHaveProperty('hashDeOperacion');
    expect(solicitud).toMatchObject({ accion: 'vender_lote_vencido', cajaId: 'c1', monto: null, usuario: 'jefe' });
    expect(solicitud.vencidos).toMatchObject({
      tipo: 'venta',
      claveDeIdempotencia: clave,
      clienteId: 'cli1',
      motivoDeLoteVencido: 'otro',
      motivoDeLoteVencidoTexto: 'para los cerdos',
    });
  });

  it('repite la misma venta con la autorización y el mismo motivo', async () => {
    const cobro = cobroNuevo();
    const datos = { pagos: [], motivo: null, motivoTexto: '' };
    await cobro.registrar(datos);
    await cobro.autorizarLoteVencido({ ...credenciales, motivo: 'reproceso' });
    await cobro.registrar(datos);

    const [primera, segunda] = vi.mocked(apiVentas.registrar).mock.calls.map((llamada) => llamada[0]);
    expect(segunda).toMatchObject({
      claveDeIdempotencia: primera!.claveDeIdempotencia,
      autorizacionDeLoteVencidoId: 'a1',
      motivoDeLoteVencido: 'reproceso',
      motivoDeLoteVencidoTexto: null,
    });
  });

  it('no arrastra la autorización a una venta distinta', async () => {
    const cobro = cobroNuevo();
    await cobro.registrar({ pagos: [], motivo: null, motivoTexto: '' });
    await cobro.autorizarLoteVencido(credenciales);
    await cobro.registrar({ pagos: [], motivo: null, motivoTexto: '', clienteId: 'otro-cliente' });

    expect(vi.mocked(apiVentas.registrar).mock.calls[1]![0].autorizacionDeLoteVencidoId).toBeNull();
  });

  it('la autorización que el servidor rechaza se descarta y no se vuelve a mandar', async () => {
    const cobro = cobroNuevo();
    const datos = { pagos: [], motivo: null, motivoTexto: '' };
    await cobro.registrar(datos);
    await cobro.autorizarLoteVencido(credenciales);

    const accion = autorizacionQueYaNoSirve('autorizacion_invalida', { accion: 'vender_lote_vencido' });
    cobro.descartarAutorizacion(accion!);
    await cobro.registrar(datos);

    expect(accion).toBe('vender_lote_vencido');
    expect(vi.mocked(apiVentas.registrar).mock.calls[1]![0].autorizacionDeLoteVencidoId).toBeNull();
  });
});
