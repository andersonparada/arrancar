import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiVentas } from '../../servicios/ventas.api';
import { CobroEnCurso, type EntornoDeCobro } from '../cobro-en-curso';
import { autorizacionQuePide } from '../reglas-del-mostrador';

const entorno: EntornoDeCobro = {
  cajaId: () => 'caja',
  formaId: () => 'forma',
  esDirecta: () => false,
  lineas: () => [],
  totales: () => ({ subtotal: 10000, descuento: 0, total: 10000 }),
};

const base = { motivo: null, motivoTexto: '' };

describe('cobrar al crédito', () => {
  const registrar = vi.spyOn(apiVentas, 'registrar').mockResolvedValue({} as never);
  beforeEach(() => registrar.mockClear());

  it('de contado y sin cliente manda lo de siempre', async () => {
    await new CobroEnCurso(entorno).registrar({ ...base, pagos: [], condicion: 'contado', entrega: 'entregada' });
    const enviado = registrar.mock.calls[0]![0];
    expect(enviado).not.toHaveProperty('clienteId');
    expect(enviado).not.toHaveProperty('condicion');
    expect(enviado).not.toHaveProperty('entrega');
  });

  it('manda cliente y condición; autoriza lo que se fía y, en la directa, lo que se recibe', async () => {
    const cobro = new CobroEnCurso(entorno);
    const pagos = [{ medioId: 'm', monto: '30.00' }];
    await cobro.registrar({ ...base, pagos, clienteId: 'c', condicion: 'mixto' });
    expect(registrar.mock.calls[0]![0]).toMatchObject({ clienteId: 'c', condicion: 'mixto' });
    expect(cobro.montoDe('exceder_limite')).toBe(7000);
    expect(cobro.montoDe('cobro_directo_sobre_tope')).toBe(3000);
  });

  it('pide autorización del límite solo si el servidor dice que se puede autorizar', () => {
    const codigo = 'limite_de_credito_excedido';
    expect(autorizacionQuePide(codigo, false, { autorizable: true })).toBe('exceder_limite');
    expect(autorizacionQuePide(codigo, false, undefined)).toBeNull();
  });
});
