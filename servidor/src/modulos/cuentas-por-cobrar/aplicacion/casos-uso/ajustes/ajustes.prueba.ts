import { beforeEach, describe, expect, it } from 'vitest';
import { EscenarioDeSaldos } from '../../../pruebas/escenario-de-saldos.js';
import { AnularAjuste } from './anular-ajuste.js';
import { RegistrarAjuste } from './registrar-ajuste.js';

let e: EscenarioDeSaldos;
beforeEach(() => {
  e = new EscenarioDeSaldos();
});

const registrar = (documentoId: string, monto: string) =>
  new RegistrarAjuste(e.comunes()).ejecutar(e.operador, { documentoId, monto, motivo: 'Centavos' });

describe('diferencias menores', () => {
  it('perdona hasta el tope de la empresa, contando las que ya tiene', async () => {
    const factura = e.factura();
    await expect(registrar(factura.id, '0.60')).resolves.toMatchObject({ monto: '0.60', estado: 'vigente' });
    await expect(registrar(factura.id, '0.41')).rejects.toMatchObject({ codigo: 'diferencia_menor_sobre_el_tope' });
    expect(e.publicador.nombres()).toEqual(['cuentas-por-cobrar.ajuste_registrado']);
    expect(e.libro.ordenes).toEqual([{ documentoId: factura.documentoId, procesado: true }]);
  });

  it('al anular vuelve a deberse, con rastro', async () => {
    const { id } = await registrar(e.factura().id, '0.60');
    const anular = new AnularAjuste(e.comunes());
    await anular.ejecutar(e.operador, { id, motivo: 'Se cobrará' });
    expect(e.ajustes.lista[0]!.estado).toBe('anulado');
    expect(e.auditoria.acciones()).toEqual(['cuentas-por-cobrar.ajustes:anular']);
    await expect(anular.ejecutar(e.operador, { id, motivo: 'Otra vez' })).rejects.toMatchObject({
      codigo: 'ajuste_no_vigente',
    });
  });
});

describe('diferencia perdonada en un saldo reabierto', () => {
  it('no se registra con fecha anterior al día en que cabe', async () => {
    e.cabida.reabiertoEl = '9999-01-01';
    await expect(registrar(e.factura().id, '0.60')).rejects.toMatchObject({ codigo: 'fecha_de_aplicacion_invalida' });
    expect(e.ajustes.lista).toEqual([]);
  });
});
