import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, reactive, ref } from 'vue';
import { apiLigas } from '../../servicios/ligas.api';
import type { FacturaEnEdicion } from './edicion-de-factura';
import { crearEnlaceDeLiga, usarLigaDeLaVenta } from './usar-liga-de-la-venta';

afterEach(() => vi.restoreAllMocks());

describe('aviso de ventas sin factura en «Venta con factura»', () => {
  it('cuenta solo las del cliente que dice el servidor, no las de mostrador de la lista', async () => {
    const mostrador = { ventaId: 'm', numero: '1', fecha: '2027-01-01', totalCentavos: 100 };
    vi.spyOn(apiLigas, 'porLigar').mockResolvedValue({
      ventas: [{ ...mostrador, condicion: 'contado', motivo: null }],
      enOtraCaja: 3,
      delCliente: 0,
      delDia: null,
    });
    const clienteId = ref<string | null>(null);
    const factura = { fechaDeEmision: '2027-01-01', numero: '', total: '' } as FacturaEnEdicion;

    const liga = effectScope().run(() =>
      usarLigaDeLaVenta({
        factura: () => factura,
        clienteId: () => clienteId.value,
        donde: () => ({ cajaId: 'caja', tipoConfirmado: false }),
        enlace: crearEnlaceDeLiga(),
        repetir: async () => {},
        confirmarElTipo: async () => true,
        alLigar: () => {},
      }),
    )!;
    clienteId.value = 'cliente';
    await vi.waitFor(() => expect(apiLigas.porLigar).toHaveBeenCalled());
    await Promise.resolve();

    expect(liga.ventasDelCliente.value).toBe(0);
  });
});

const halladasDe = (delCliente: number) => ({ ventas: [], enOtraCaja: 0, delCliente, delDia: null });

const armar = (factura: () => FacturaEnEdicion, enlace = crearEnlaceDeLiga()) =>
  effectScope().run(() =>
    usarLigaDeLaVenta({
      factura,
      clienteId: () => 'cliente',
      donde: () => ({ cajaId: 'caja', tipoConfirmado: false }),
      enlace,
      repetir: async () => {},
      confirmarElTipo: async () => true,
      alLigar: () => {},
    }),
  )!;

describe('al cambiar lo escrito', () => {
  const escrita = () => reactive({ fechaDeEmision: '2027-01-01', numero: '1', total: '100' }) as FacturaEnEdicion;

  it.each(['total', 'fechaDeEmision'] as const)('«es otra venta» se olvida al cambiar %s', async (campo) => {
    vi.spyOn(apiLigas, 'porLigar').mockResolvedValue(halladasDe(0));
    const factura = escrita();
    const enlace = crearEnlaceDeLiga();
    armar(() => factura, enlace);
    enlace.otra.value = { esOtraVenta: true };

    factura[campo] = '2027-01-02';
    await nextTick();

    expect(enlace.otra.value).toEqual({});
  });

  it('una respuesta atrasada no pisa a la de la fecha nueva', async () => {
    let responderLaVieja!: (valor: ReturnType<typeof halladasDe>) => void;
    const vieja = new Promise<ReturnType<typeof halladasDe>>((resolver) => (responderLaVieja = resolver));
    vi.spyOn(apiLigas, 'porLigar').mockReturnValueOnce(vieja).mockResolvedValue(halladasDe(2));
    const factura = escrita();
    const clienteId = ref<string | null>(null);
    const liga = effectScope().run(() =>
      usarLigaDeLaVenta({
        ...{ factura: () => factura, clienteId: () => clienteId.value, enlace: crearEnlaceDeLiga() },
        ...{ donde: () => ({ cajaId: 'caja', tipoConfirmado: false }), repetir: async () => {} },
        ...{ confirmarElTipo: async () => true, alLigar: () => {} },
      }),
    )!;
    clienteId.value = 'cliente';
    await nextTick();
    factura.fechaDeEmision = '2027-01-03';
    await vi.waitFor(() => expect(liga.ventasDelCliente.value).toBe(2));

    responderLaVieja(halladasDe(9));
    await nextTick();

    expect(liga.ventasDelCliente.value).toBe(2);
  });
});
