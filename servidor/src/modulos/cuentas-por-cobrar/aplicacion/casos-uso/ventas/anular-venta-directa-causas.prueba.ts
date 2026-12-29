import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { MercaderiaDeAnulacion } from '../../../dominio/descarga-de-venta.js';
import { AutorizacionInvalida } from '../../../dominio/errores-de-turnos.js';
import { EscenarioDeVentasEnMemoria, P } from '../../../pruebas/escenario-de-ventas.js';
import { huellaDeAnulacionDirecta } from '../../apoyo/ventas/huella-de-anulacion-directa.js';

const MERMA: MercaderiaDeAnulacion = { volvio: false, causa: 'merma', causaConcreta: 'sin_causa_exceptuada' };
const conCausas = (...articulos: string[]): MercaderiaDeAnulacion => ({
  ...MERMA,
  causasPorArticulo: articulos.map((articuloId) => ({ articuloId, causa: 'caso_fortuito' })),
});

const huella = (ventaId: string, cajaId: string, mercaderia: MercaderiaDeAnulacion) =>
  huellaDeAnulacionDirecta({
    ...{ accion: 'anular_venta', motivo: 'Error', mercaderia, delPasado: false },
    venta: { id: ventaId, cajaId, total: '50.00' },
    devolucion: { recibio: null, partes: [] },
  });

/** Una venta de caja directa con la autorización de otra persona para anularla con esa mercadería. */
async function ventaAutorizada(mercaderia: MercaderiaDeAnulacion) {
  const e = await new EscenarioDeVentasEnMemoria().preparar();
  const venta = await e.registrar.ejecutar(e.operador, e.solicitud());
  e.ventas.paraAnular = { claseDeCaja: 'directa', estadoDelTurno: null };
  e.darPermisos(`${P}.ventas.anular`);
  const { id: autorizacionId } = await e.autorizaciones.emitir({
    ...{ empresaId: e.operador.empresaId, cajaId: e.cajaId, accion: 'anular_venta', monto: '50.00' },
    hashDeOperacion: huella(venta.id, e.cajaId, mercaderia),
    ...{ solicitadaPor: e.operador.usuarioId, autorizadaPor: randomUUID(), autoaprobada: false },
  });
  const anular = (enviada: MercaderiaDeAnulacion) =>
    e.anular.ejecutar(e.operador, { ventaId: venta.id, motivo: 'Error', autorizacionId, mercaderia: enviada });
  return { e, anular };
}

describe('anular sin caja: la autorización firma las causas por ingrediente', () => {
  it('autorizada sin causas, no sirve para anular con ellas', async () => {
    const { e, anular } = await ventaAutorizada(MERMA);

    await expect(anular(conCausas('leche'))).rejects.toThrow(AutorizacionInvalida);
    expect(e.ventas.anuladas.size).toBe(0);
  });

  it('cambiar de ingrediente la causa la invalida, y el orden no', async () => {
    const { anular } = await ventaAutorizada(conCausas('leche', 'azucar'));

    await expect(anular(conCausas('leche'))).rejects.toThrow(AutorizacionInvalida);
    await expect(anular(conCausas('azucar', 'leche'))).resolves.toMatchObject({ estado: 'anulada' });
  });

  it('sin causas por ingrediente la huella es la de siempre', () => {
    expect(huella('v', 'c', { ...MERMA, causasPorArticulo: [] })).toBe(huella('v', 'c', MERMA));
  });
});
