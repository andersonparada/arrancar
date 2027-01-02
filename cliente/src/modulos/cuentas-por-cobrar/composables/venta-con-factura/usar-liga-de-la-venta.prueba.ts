import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, reactive, ref } from 'vue';
import { apiLigas } from '../../servicios/ligas.api';
import { apiVentas, type Venta } from '../../servicios/ventas.api';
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
        alLigar: () => {},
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

const lista = {
  ...halladasDe(0),
  ventas: ['a', 'b'].map((ventaId) => ({
    ...{ ventaId, numero: ventaId, fecha: '2027-01-01', totalCentavos: 5000 },
    ...{ condicion: 'contado' as const, motivo: null, sinCliente: false, cajaId: 'caja' },
  })),
};

async function elegirDesdeElAviso() {
  vi.spyOn(apiLigas, 'porLigar').mockResolvedValue(lista);
  const registrar = vi.spyOn(apiVentas, 'registrarConFactura');
  const factura = reactive({
    ...{ tipoDte: 'FACT', serie: 'A', numero: '7', autorizacion: 'x', localidadId: 'l' },
    ...{ fechaDeEmision: '2027-01-01', total: '100.00' },
  }) as FacturaEnEdicion;
  const liga = armar(() => factura);
  await liga.elegir();
  liga.pregunta.marcar('a');
  liga.pregunta.marcar('b');
  await liga.pregunta.si();
  return { liga, registrar, factura };
}

describe('las ventas elegidas desde el aviso', () => {
  beforeEach(() => setActivePinia(createPinia()));
  it('«Usar las elegidas» no registra nada: quedan en el formulario', async () => {
    const { liga, registrar } = await elegirDesdeElAviso();

    expect(registrar).not.toHaveBeenCalled();
    expect(liga.elegidas.value?.ids).toEqual(['a', 'b']);
    expect(liga.pregunta.abierta.value).toBeNull();
  });

  it('se registran al confirmar y dejan de estar elegidas', async () => {
    const { liga, registrar } = await elegirDesdeElAviso();
    registrar.mockResolvedValue({ id: 'v', numero: '1' } as unknown as Venta);

    await liga.registrarElegidas();

    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ ventasAnotadas: ['a', 'b'] }));
    expect(liga.elegidas.value).toBeNull();
  });

  it('si el servidor las rechaza, se abre la lista con ellas marcadas y el motivo', async () => {
    const { liga, registrar } = await elegirDesdeElAviso();
    registrar.mockRejectedValue(new Error('No se puede.'));

    await liga.registrarElegidas();

    expect(liga.pregunta.error.value).toBe('No se puede.');
    expect(liga.pregunta.ids.value).toEqual(['a', 'b']);
    expect(liga.elegidas.value).not.toBeNull();
  });

  it('se sueltan al cambiar el total y al contestar «ninguna»', async () => {
    const { liga, factura } = await elegirDesdeElAviso();
    factura.total = '50.00';
    await nextTick();
    expect(liga.elegidas.value).toBeNull();

    const otra = await elegirDesdeElAviso();
    await otra.liga.elegir();
    otra.liga.pregunta.no();
    expect(otra.liga.elegidas.value).toBeNull();
  });
});
