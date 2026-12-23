import { describe, expect, it } from 'vitest';
import { EscenarioDeVentasEnMemoria, P } from '../../../pruebas/escenario-de-ventas.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import { EntregarVenta } from './entregar-venta.js';

/** Soporte con un rol de acceso total en la cuenta: la regla no depende de los permisos (VCJ-8, punto 32). */
async function soporteConTodo() {
  const e = await new EscenarioDeVentasEnMemoria().preparar();
  e.darPermisos(`${P}.ventas.vender-sin-turno`, `${P}.ventas.credito`, `${P}.ventas.retrofechar`);
  return { e, soporte: { ...e.operador, esSuperacceso: true } };
}

const RECHAZO = { codigo: 'superacceso_no_vende' };

describe('el superacceso no vende ni entrega', () => {
  it('no registra una venta, sin rastro', async () => {
    const { e, soporte } = await soporteConTodo();

    await expect(e.registrar.ejecutar(soporte, e.solicitud())).rejects.toMatchObject(RECHAZO);
    expect(e.ventas.guardadas).toEqual([]);
    expect(e.publicador.nombres()).toEqual([]);
  });

  it('no entrega un pedido: se rechaza antes de buscarlo', async () => {
    const { e, soporte } = await soporteConTodo();
    // Sin repositorio de pedidos: si llegara a buscarlo, fallaría con otro error.
    const entregar = new EntregarVenta({
      guardia: guardiaDePrueba(e.unidad),
      permisosDeUsuario: e.permisos,
      reloj: e.reloj,
    } as unknown as ConstructorParameters<typeof EntregarVenta>[0]);
    const solicitud = { ventaId: 'v', pagos: [] } as unknown as Parameters<EntregarVenta['ejecutar']>[1];

    await expect(entregar.ejecutar(soporte, solicitud)).rejects.toMatchObject(RECHAZO);
  });
});
