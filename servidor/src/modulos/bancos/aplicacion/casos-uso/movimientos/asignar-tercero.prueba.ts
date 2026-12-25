import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CantidadInvalidaParaReclasificar } from '../../../dominio/errores-de-conceptos.js';
import { TerceroNoAsignable } from '../../../dominio/errores-de-tercero.js';
import { CLIENTE_DE_PRUEBA, OTRO_CLIENTE_DE_PRUEBA } from '../../../pruebas/dobles-de-terceros.js';
import { armarEntorno, nota, operador } from './soporte-de-pruebas-de-movimientos.js';

const AJENO = '0190a000-0000-7000-8000-0000000000ff';

let casos: ReturnType<typeof armarEntorno>;

beforeEach(() => {
  casos = armarEntorno({ permiteSobregiro: true, cuentasPorPagar: true });
});

const registrar = async (cambios: Parameters<typeof nota>[0] = {}) =>
  (await casos.crear.ejecutar(operador, nota(cambios))).id;

const asignar = (...asignaciones: Array<[string, string | null]>) =>
  casos.asignarTercero.ejecutar(
    operador,
    asignaciones.map(([movimientoId, terceroId]) => ({ movimientoId, terceroId })),
  );

describe('decir de quién es el dinero de notas ya registradas (CT-TER-B)', () => {
  it('lo asigna, lo audita como corrección, lo publica y no repite lo que ya estaba', async () => {
    const uno = await registrar();
    const dos = await registrar({ terceroId: CLIENTE_DE_PRUEBA });

    const resultado = await asignar([uno, CLIENTE_DE_PRUEBA], [dos, CLIENTE_DE_PRUEBA]);

    expect(resultado).toEqual({ asignados: 1, sinCambio: 1 });
    expect(casos.auditoria.entradas).toEqual([
      expect.objectContaining({ recurso: 'bancos.movimientos', registroId: uno, accion: 'corregir' }),
    ]);
    expect(casos.publicador.publicados.at(-1)).toMatchObject({
      nombre: 'bancos.movimiento_reclasificado',
      datos: { movimientoId: uno, terceroDespues: CLIENTE_DE_PRUEBA },
    });
  });

  it('quita el tercero con nulo', async () => {
    const id = await registrar({ terceroId: OTRO_CLIENTE_DE_PRUEBA });

    expect(await asignar([id, null])).toEqual({ asignados: 1, sinCambio: 0 });
    expect((await casos.obtener.ejecutar(operador, id)).terceroId).toBeNull();
  });

  it('rechaza el de otra cuenta, lo marcado, lo anulado, lo repetido y la lista vacía', async () => {
    const id = await registrar({ tipo: 'debito' });
    const marcada = await registrar({ tipo: 'debito', conceptoId: undefined, marcarParaCuentasPorPagar: true });
    const anulada = await registrar();
    await casos.anular.ejecutar(operador, { movimientoId: anulada, motivo: 'Error', fecha: '2026-01-20' });

    await expect(asignar([id, AJENO])).rejects.toThrow(RecursoNoEncontrado);
    await expect(asignar([marcada, CLIENTE_DE_PRUEBA])).rejects.toThrow(TerceroNoAsignable);
    await expect(asignar([anulada, CLIENTE_DE_PRUEBA])).rejects.toThrow(TerceroNoAsignable);
    await expect(asignar([id, null], [id, null])).rejects.toThrow(CantidadInvalidaParaReclasificar);
    await expect(asignar()).rejects.toThrow(CantidadInvalidaParaReclasificar);
  });
});
