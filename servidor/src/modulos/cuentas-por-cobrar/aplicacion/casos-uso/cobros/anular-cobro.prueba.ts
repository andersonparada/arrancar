import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashDeAnulacionDeCobro } from '../../../dominio/devolucion.js';
import { EscenarioDeSaldos } from '../../../pruebas/escenario-de-saldos.js';
import { AnularCobro } from './anular-cobro.js';

let e: EscenarioDeSaldos;
beforeEach(() => {
  e = new EscenarioDeSaldos();
});

const anular = (cobroId: string, autorizacionId?: string) =>
  new AnularCobro(e.deAnular()).ejecutar(e.operador, {
    cobroId,
    motivo: 'Se registró mal',
    autorizacionId,
    puedeAnularDelPasado: true,
  });

describe('anular un cobro', () => {
  it('anula la nota de Bancos del depósito, sus aplicaciones y deja rastro', async () => {
    const [recibo, factura] = [e.recibo(), e.factura()];
    const linea = { cobroId: recibo.id, cargoId: factura.id, clienteId: e.cliente, montoCentavos: 5000 };
    await e.saldos.agregarAplicaciones([{ ...linea, fecha: '2026-03-12', cruceId: null }]);
    await anular(recibo.id);
    expect(e.banco.anulados).toEqual([recibo.movimientoId]);
    expect(e.saldos.aplicaciones[0]!.vigente).toBe(false);
    expect(e.auditoria.acciones()).toEqual(['cuentas-por-cobrar.cobros:anular']);
    expect(e.libro.ordenes).toEqual([{ documentoId: factura.documentoId, procesado: false }]);
    expect(e.publicador.nombres()).toEqual(['cuentas-por-cobrar.cobro_anulado']);
  });

  it('devuelve sus retenciones a pendientes en Libro de ventas y suelta el cargo', async () => {
    const [recibo, factura] = [e.recibo(), e.factura()];
    const retencion = { id: crypto.randomUUID(), cargoId: factura.id, montoCentavos: 500, fecha: '2026-03-12' };
    e.retencionesAplicadas = [{ ...retencion, retencionRecibidaId: 'retencion-1' }];
    await anular(recibo.id);
    expect(e.retenciones.descontadas).toEqual([{ retencionId: 'retencion-1', cobroId: null, fecha: null }]);
    expect(e.libro.ordenes).toEqual([{ documentoId: factura.documentoId, procesado: false }]);
  });

  it('una nota ligada solo se suelta: su movimiento sigue en Bancos', async () => {
    await anular(e.recibo({ forma: 'nota_ligada' }).id);
    expect(e.banco.anulados).toEqual([]);
    expect(e.publicador.publicados[0]!.datos).toMatchObject({ anulacionEnBancos: null, fechaEnBancos: null });
  });

  it('un cobro directo exige la autorización de una segunda persona', async () => {
    const recibo = e.recibo({ forma: 'directo', movimientoId: null });
    await expect(anular(recibo.id)).rejects.toMatchObject({ codigo: 'anulacion_directa_sin_segunda_persona' });
    const autorizacionId = crypto.randomUUID();
    e.autorizaciones.vigentes.set(autorizacionId, {
      accion: 'anular_cobro_directo',
      hash: hashDeAnulacionDeCobro(recibo.id),
    });
    const dependencias = e.deAnular();
    const anotada = vi.spyOn(dependencias.anulaciones, 'anular');
    const pedido = { cobroId: recibo.id, motivo: 'Se registró mal', autorizacionId, puedeAnularDelPasado: true };
    await new AnularCobro(dependencias).ejecutar(e.operador, pedido);
    expect(anotada).toHaveBeenCalledWith(recibo.id, expect.objectContaining({ autorizacionId }));
  });
});
