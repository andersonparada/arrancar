import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { Venta, VentaPedida } from '../servicios/ventas.api';
import { CobroEnCurso } from './cobro-en-curso';
import type { LineaDelCarrito } from './edicion-de-venta';
import { ventaPendienteDe, type AlmacenDeLaPestana } from './venta-pendiente';

/** Un servidor que guarda por clave, como el de verdad: el mismo contenido responde la venta y otro, 409. */
class Servidor {
  readonly ventas = new Map<string, { contenido: string; id: string }>();
  senal: 'bien' | 'sin_respuesta' | 'sin_senal' = 'bien';

  registrar = async (venta: VentaPedida): Promise<Venta> => {
    if (this.senal === 'sin_senal') throw new TypeError('Failed to fetch');
    const contenido = JSON.stringify([venta.cajaId, venta.lineas]);
    const previa = this.ventas.get(venta.claveDeIdempotencia);
    if (previa && previa.contenido !== contenido) {
      const detalles = { ventaId: previa.id, numero: 'CV-1', total: '20.00' };
      throw new ErrorApi(409, { codigo: 'clave_de_idempotencia_reutilizada', mensaje: 'Ya estaba', detalles });
    }
    const id = previa?.id ?? `v${this.ventas.size + 1}`;
    this.ventas.set(venta.claveDeIdempotencia, { contenido, id });
    if (this.senal === 'sin_respuesta') throw new TypeError('Failed to fetch');
    return { id } as Venta;
  };
}

const pestana = (): AlmacenDeLaPestana => {
  const datos = new Map<string, string>();
  return {
    getItem: (clave) => datos.get(clave) ?? null,
    setItem: (clave, valor) => void datos.set(clave, valor),
    removeItem: (clave) => void datos.delete(clave),
  };
};

const linea = (cantidad: string): LineaDelCarrito => ({
  productoId: 'p1',
  nombre: 'Queso',
  precioEnCentavos: 1000,
  cantidad,
  descuento: null,
});
const datos = { pagos: [], motivo: null, motivoTexto: '' };

let servidor: Servidor;
let almacen: AlmacenDeLaPestana;
let cantidad: string;
let caja: string;

const cobroNuevo = (enviar = servidor.registrar, otraVenta?: () => string | null) =>
  new CobroEnCurso({
    cajaId: () => caja,
    formaId: () => 'f1',
    esDirecta: () => true,
    lineas: () => [linea(cantidad)],
    totales: () => ({ subtotal: 2000, descuento: 0, total: 2000 }),
    enviar,
    otraVenta,
    pendiente: ventaPendienteDe('mostrador', () => ({ usuarioId: 'u', empresaId: 'e' }), almacen),
  });

beforeEach(() => {
  setActivePinia(createPinia());
  servidor = new Servidor();
  almacen = pestana();
  cantidad = '2';
  caja = 'c1';
});

describe('cobrar sin saber si la venta quedó guardada', () => {
  it('guardada: cambiar la cantidad o la caja no crea otra, se nombra la que ya está', async () => {
    const cobro = cobroNuevo();
    servidor.senal = 'sin_respuesta';
    await expect(cobro.registrar(datos)).rejects.toThrow();
    [servidor.senal, cantidad, caja] = ['bien', '3', 'c2'];

    await expect(cobro.registrar(datos)).rejects.toThrow('Ya estaba');
    expect(servidor.ventas.size).toBe(1);
    expect(cobro.intento.yaGuardada).toMatchObject({ ventaId: 'v1', numero: 'CV-1' });
  });

  it('no guardada: entra lo nuevo, una sola vez', async () => {
    const cobro = cobroNuevo();
    servidor.senal = 'sin_senal';
    await expect(cobro.registrar(datos)).rejects.toThrow();
    [servidor.senal, cantidad] = ['bien', '3'];

    await expect(cobro.comprobar()).resolves.toMatchObject({ id: 'v1' });
    expect([servidor.ventas.size, cobro.intento.enDuda]).toEqual([1, false]);
  });

  it('sigue sin señal: queda la duda y la misma clave', async () => {
    const cobro = cobroNuevo();
    servidor.senal = 'sin_senal';
    await expect(cobro.registrar(datos)).rejects.toThrow();
    const clave = cobro.intento.actual?.clave;
    cantidad = '5';
    await expect(cobro.comprobar()).rejects.toThrow();

    expect([cobro.intento.enDuda, cobro.intento.actual?.clave]).toEqual([true, clave]);
  });

  it('recargar en medio: la página nueva comprueba la que se envió', async () => {
    servidor.senal = 'sin_respuesta';
    await expect(cobroNuevo().registrar(datos)).rejects.toThrow();
    servidor.senal = 'bien';
    const recargado = cobroNuevo();

    expect(recargado.intento.pendiente?.lineas).toHaveLength(1);
    await expect(recargado.comprobar()).resolves.toMatchObject({ id: 'v1' });
    expect(servidor.ventas.size).toBe(1);
    expect(cobroNuevo().intento.enDuda).toBe(false);
  });

  it('duda y luego rechazo claro: la caja se puede cambiar y la venta lleva clave nueva', async () => {
    const enviadas: VentaPedida[] = [];
    const cobro = cobroNuevo((venta) => {
      enviadas.push(venta);
      return enviadas.length === 2
        ? Promise.reject(new ErrorApi(422, { codigo: 'sin_existencia', mensaje: 'No hay' }))
        : servidor.registrar(venta);
    });
    servidor.senal = 'sin_senal';
    await expect(cobro.registrar(datos)).rejects.toThrow();
    await expect(cobro.comprobar()).rejects.toThrow('No hay');
    [servidor.senal, caja] = ['bien', 'c2'];
    await cobro.registrar(datos);

    expect(enviadas[2]?.cajaId).toBe('c2');
    expect(enviadas[2]?.claveDeIdempotencia).not.toBe(enviadas[0]?.claveDeIdempotencia);
  });

  it('una caja inactiva se responde antes de buscar la clave: sigue la duda', async () => {
    const cobro = cobroNuevo(() => Promise.reject(new ErrorApi(422, { codigo: 'caja_inactiva', mensaje: 'Inactiva' })));
    await expect(cobro.registrar(datos)).rejects.toThrow();
    expect(cobro.intento.enDuda).toBe(false);
    servidor.senal = 'sin_senal';
    const dudoso = cobroNuevo();
    await expect(dudoso.registrar(datos)).rejects.toThrow();
    const reintento = cobroNuevo(() =>
      Promise.reject(new ErrorApi(422, { codigo: 'caja_inactiva', mensaje: 'Inactiva' })),
    );
    await expect(reintento.comprobar()).rejects.toThrow('Inactiva');

    expect(reintento.intento.enDuda).toBe(true);
  });

  it('con otra factura en pantalla no se registra: se comprueba la que se envió', async () => {
    let numero = 'A';
    const otraVenta = () => (numero === 'A' ? null : 'Primero toque «Comprobar»');
    const cobro = cobroNuevo(servidor.registrar, otraVenta);
    servidor.senal = 'sin_senal';
    await expect(cobro.registrar(datos)).rejects.toThrow();
    const clave = cobro.intento.actual?.clave;
    [servidor.senal, numero, cantidad] = ['bien', 'B', '7'];

    await expect(cobro.registrar(datos)).rejects.toThrow('Primero toque');
    await cobro.comprobar();
    expect([...servidor.ventas.keys()]).toEqual([clave]);
    expect(servidor.ventas.get(clave!)?.contenido).toContain('"2"');
  });

  it('«es otra venta» suelta la clave y registra una segunda', async () => {
    const cobro = cobroNuevo();
    servidor.senal = 'sin_respuesta';
    await expect(cobro.registrar(datos)).rejects.toThrow();
    servidor.senal = 'bien';
    cobro.intento.soltar();
    await cobro.registrar(datos);

    expect(servidor.ventas.size).toBe(2);
  });
});
