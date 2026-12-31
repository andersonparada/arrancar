import { describe, expect, it } from 'vitest';
import { ref } from 'vue';
import type { FormaDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import { hashDeLaOperacion } from './hash-de-autorizacion';
import {
  autorizacionQuePide,
  categoriasDe,
  formaPredeterminada,
  formasDeLaCaja,
  productoPorCodigo,
  productosDelMostrador,
} from './reglas-del-mostrador';
import { soltarLaFormaSoloAlCredito } from './usar-puesto-de-venta';

const forma = (id: string, nombre: string, extra: Partial<FormaDelMostrador> = {}): FormaDelMostrador => ({
  id,
  nombre,
  activa: true,
  clase: 'control',
  admiteCredito: false,
  tituloDelComprobante: 'Ticket',
  plantilla: 'ticket_80',
  aplicaATodasLasCajas: true,
  aplicaATodosLosUsuarios: true,
  cajas: [],
  usuarios: [],
  ...extra,
});

const producto = (id: string, nombre: string, extra: Partial<ProductoDelMostrador> = {}): ProductoDelMostrador => ({
  id,
  nombre,
  codigo: null,
  tipo: 'servicio',
  precio: '10.00',
  categoriaDeVenta: null,
  activo: true,
  articuloId: null,
  descarga: 'ninguna',
  componentes: [],
  ...extra,
});

describe('formas que se ofrecen', () => {
  const formas = [
    forma('z', 'Ticket'),
    forma('a', 'Nota de venta', { aplicaATodasLasCajas: false, cajas: [{ cajaId: 'c1', predeterminada: true }] }),
    forma('i', 'Inactiva', { activa: false }),
    forma('u', 'De otro', { aplicaATodosLosUsuarios: false, usuarios: ['otro'] }),
  ];

  it('deja las activas de esa caja y usuario, por nombre', () => {
    expect(formasDeLaCaja(formas, 'c1', 'yo').map((f) => f.id)).toEqual(['a', 'z']);
    expect(formasDeLaCaja(formas, 'c2', 'yo').map((f) => f.id)).toEqual(['z']);
    expect(formasDeLaCaja(formas, 'c2', 'otro').map((f) => f.id)).toEqual(['u', 'z']);
  });

  it('elige la predeterminada de la caja o, si no hay, la primera', () => {
    const ofrecidas = formasDeLaCaja(formas, 'c1', 'yo');
    expect(formaPredeterminada(ofrecidas, 'c1')?.id).toBe('a');
    expect(formaPredeterminada(formasDeLaCaja(formas, 'c2', 'yo'), 'c2')?.id).toBe('z');
    expect(formaPredeterminada([], 'c1')).toBeNull();
    const [primera, segunda] = formasDeLaCaja(formas, 'c2', 'yo');
    const conCambiaria = [{ ...primera!, soloAlCredito: true }, segunda ?? primera!];
    expect(formaPredeterminada(conCambiaria, 'c9')).toBe(conCambiaria[1]);
  });
});

describe('productos', () => {
  const productos = [
    producto('1', 'Té', { categoriaDeVenta: 'Bebidas', codigo: '7401' }),
    producto('2', 'Café', { categoriaDeVenta: 'Bebidas' }),
    producto('3', 'Flete'),
    producto('4', 'Viejo', { activo: false }),
  ];

  it('busca sin tildes ni mayúsculas, por nombre o código, y deja los activos por nombre', () => {
    expect(productosDelMostrador(productos, { texto: 'CAFE', categoria: null }).map((p) => p.id)).toEqual(['2']);
    expect(productosDelMostrador(productos, { texto: '7401', categoria: null }).map((p) => p.id)).toEqual(['1']);
    expect(productosDelMostrador(productos, { texto: '', categoria: null }).map((p) => p.id)).toEqual(['2', '3', '1']);
  });

  it('filtra por categoría y agrupa los que no tienen en «Otros»', () => {
    expect(categoriasDe(productos)).toEqual(['Bebidas', 'Otros']);
    expect(productosDelMostrador(productos, { texto: '', categoria: 'Otros' }).map((p) => p.id)).toEqual(['3']);
  });

  it('encuentra el producto de un código leído', () => {
    expect(productoPorCodigo(productos, ' 7401 ')?.id).toBe('1');
    expect(productoPorCodigo(productos, '0000')).toBeNull();
  });
});

describe('qué autorización pide el servidor', () => {
  it('distingue el descuento y el cobro directo sobre el tope', () => {
    expect(autorizacionQuePide('descuento_sin_permiso', false)).toBe('descuento');
    expect(autorizacionQuePide('autorizacion_requerida', true)).toBe('cobro_directo_sobre_tope');
    expect(autorizacionQuePide('autorizacion_requerida', false)).toBeNull();
    expect(autorizacionQuePide('pago_no_cuadra', true)).toBeNull();
  });
});

describe('el hash que liga la autorización a la venta', () => {
  it('es el sha-256 de accion|caja|referencia|centavos, como lo calcula el servidor', async () => {
    // sha256 de «descuento|caja-1|clave-9|1250», calculado aparte con sha256sum.
    const esperado = '758e5ccae541f16362bb67fc181a5a2bd71432567303a8797450a2c6d6fe4f9c';
    const hash = await hashDeLaOperacion({
      accion: 'descuento',
      cajaId: 'caja-1',
      referencia: 'clave-9',
      monto: '12.50',
    });
    expect(hash).toBe(esperado);
  });
});

describe('la forma que solo sirve al crédito', () => {
  const formas = [
    { id: 'cambiaria', nombre: 'A', soloAlCredito: true, cajas: [{ cajaId: 'c', predeterminada: true }] },
    { id: 'contado', nombre: 'B', cajas: [] },
  ] as unknown as FormaDelMostrador[];

  it('no se queda elegida para el siguiente cliente; las demás sí', () => {
    const elegida = ref<string | null>('cambiaria');
    soltarLaFormaSoloAlCredito(elegida, { formas, cajaId: 'c' });
    expect(elegida.value).toBe('contado');
    soltarLaFormaSoloAlCredito(elegida, { formas, cajaId: 'c' });
    expect(elegida.value).toBe('contado');
  });
});
