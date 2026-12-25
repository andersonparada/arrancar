import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { sesionDePrueba } from '@/modulos/core/composables/sesion-de-prueba.soporte';
import { apiCobros } from '../../servicios/cobros.api';
import {
  FALLO_DE_RETENCIONES,
  opcionesDeClientes,
  opcionesDeCuentas,
  SIN_PERMISO_DE_RETENCIONES,
  usarCuentaDelCliente,
} from './usar-datos-del-cobro';

describe('opciones de la pantalla Cobrar', () => {
  it('los clientes salen por nombre, con el NIT para distinguirlos', () => {
    const opciones = opcionesDeClientes([
      { id: '2', nombre: 'Zeta', nit: null },
      { id: '1', nombre: 'Álvarez', nit: '1234567K' },
    ]);
    expect(opciones[0]!.texto).toBe('Elija un cliente');
    expect(opciones[1]!.texto).toBe('Álvarez · NIT 1234567-K');
    expect(opciones[2]!.texto).toBe('Zeta');
    expect(opciones[1]!.valor).toBe('1');
    expect(opciones[2]!.valor).toBe('2');
  });

  it('las cuentas dejan fuera lo inactivo y las tarjetas de crédito', () => {
    const opciones = opcionesDeCuentas([
      { id: 'a', nombre: 'Monetaria', tipo: 'monetaria', bancoNombre: 'Banrural', activo: true },
      { id: 'b', nombre: 'Vieja', tipo: 'ahorro', bancoNombre: null, activo: false },
      { id: 'c', nombre: 'Visa', tipo: 'tarjeta_de_credito', bancoNombre: null, activo: true },
    ]);
    expect(opciones.map(({ valor }) => valor)).toEqual([null, 'a']);
    expect(opciones[1]!.texto).toBe('Monetaria · Banrural');
  });
});

describe('usarCuentaDelCliente', () => {
  it('si falla traer las facturas guarda el fallo y reintentar lo limpia', async () => {
    const { nextTick } = await import('vue');
    const { createPinia, setActivePinia } = await import('pinia');
    setActivePinia(createPinia());
    const cargos = vi.spyOn(apiCobros, 'cargosDelCliente').mockRejectedValueOnce(new Error('Sin red'));
    vi.spyOn(apiCobros, 'retencionesDelCliente').mockResolvedValue([]);
    const cuenta = usarCuentaDelCliente(ref<string | null>('c1'));
    await vi.waitFor(() => expect(cuenta.cargando.value).toBe(false));
    await nextTick();
    expect(cuenta.fallo.value).toBe('Sin red');
    cargos.mockResolvedValueOnce([]);
    await cuenta.reintentar();
    expect(cuenta.fallo.value).toBeNull();
  });
});

describe('las retenciones del cliente al cobrar', () => {
  const VER = 'libro-de-ventas.retenciones.ver';

  async function cuentaCon(modulosActivos: string[], permisos: string[], falla = false) {
    await sesionDePrueba({ modulosActivos, permisos });
    vi.spyOn(apiCobros, 'cargosDelCliente').mockResolvedValue([]);
    const pedido = vi.spyOn(apiCobros, 'retencionesDelCliente').mockResolvedValue([]);
    if (falla) pedido.mockRejectedValue(new Error('Sin red'));
    pedido.mockClear();
    const cuenta = usarCuentaDelCliente(ref<string | null>('c1'));
    await vi.waitFor(() => expect(cuenta.cargando.value).toBe(false));
    return { cuenta, pedido };
  }

  it('sin Libro de ventas no se piden ni se dice nada', async () => {
    const { cuenta, pedido } = await cuentaCon(['core'], [VER]);
    expect(pedido).not.toHaveBeenCalled();
    expect(cuenta.avisoDeRetenciones.value).toBeNull();
  });

  it('sin permiso no se piden y se pide preguntar', async () => {
    const { cuenta, pedido } = await cuentaCon(['libro-de-ventas'], []);
    expect(pedido).not.toHaveBeenCalled();
    expect(cuenta.avisoDeRetenciones.value).toBe(SIN_PERMISO_DE_RETENCIONES);
  });

  it('si falla la petición se avisa sin impedir el cobro', async () => {
    const { cuenta } = await cuentaCon(['libro-de-ventas'], [VER], true);
    expect(cuenta.avisoDeRetenciones.value).toBe(FALLO_DE_RETENCIONES);
    expect(cuenta.fallo.value).toBeNull();
  });
});
