import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { TerceroInactivo } from '../../../dominio/errores-de-tercero.js';
import {
  CLIENTE_DE_PRUEBA,
  CLIENTE_INACTIVO_DE_PRUEBA,
  OTRO_CLIENTE_DE_PRUEBA,
} from '../../../pruebas/dobles-de-terceros.js';
import { armarEntorno, nota, operador } from './soporte-de-pruebas-de-movimientos.js';

const OTRA_CUENTA_SUSCRIPTORA = '0190a000-0000-7000-8000-0000000000ff';

let casos: ReturnType<typeof armarEntorno>;

beforeEach(() => {
  casos = armarEntorno({ permiteSobregiro: true, cuentasPorPagar: true });
});

const registrar = (cambios: Parameters<typeof nota>[0] = {}) => casos.crear.ejecutar(operador, nota(cambios));

const corregir = (movimientoId: string, cambios: Parameters<typeof nota>[0]) =>
  casos.actualizar.ejecutar(operador, { movimientoId, solicitud: nota(cambios), esSaldoInicial: false });

describe('de quién es una nota (CT-TER-B)', () => {
  it('se guarda al registrarla y se publica en su evento; sin él, el evento no lo trae', async () => {
    const creada = await registrar({ terceroId: CLIENTE_DE_PRUEBA });
    await registrar();

    expect(creada.terceroId).toBe(CLIENTE_DE_PRUEBA);
    const [conTercero, sinEl] = casos.publicador.publicados.map(({ datos }) => datos as object);
    expect(conTercero).toMatchObject({ terceroId: CLIENTE_DE_PRUEBA });
    expect(sinEl).not.toHaveProperty('terceroId');
  });

  it('rechaza el de otra cuenta suscriptora y el inactivo, sin guardar nada', async () => {
    await expect(registrar({ terceroId: OTRA_CUENTA_SUSCRIPTORA })).rejects.toThrow(RecursoNoEncontrado);
    await expect(registrar({ terceroId: CLIENTE_INACTIVO_DE_PRUEBA })).rejects.toThrow(TerceroInactivo);
    expect(casos.publicador.publicados).toEqual([]);
  });

  it('al corregir, ausente lo conserva, otro lo cambia y nulo lo quita', async () => {
    const { id } = await registrar({ terceroId: CLIENTE_DE_PRUEBA });

    expect((await corregir(id, { referencia: 'Otra' })).terceroId).toBe(CLIENTE_DE_PRUEBA);
    expect((await corregir(id, { terceroId: OTRO_CLIENTE_DE_PRUEBA })).terceroId).toBe(OTRO_CLIENTE_DE_PRUEBA);
    await expect(corregir(id, { terceroId: OTRA_CUENTA_SUSCRIPTORA })).rejects.toThrow(RecursoNoEncontrado);
    expect((await corregir(id, { terceroId: null })).terceroId).toBeNull();
  });

  it('marcarla para Cuentas por pagar lo limpia, y registrada ya marcada no lo guarda', async () => {
    const debito = { tipo: 'debito' as const, terceroId: CLIENTE_DE_PRUEBA };
    const { id } = await registrar(debito);

    expect((await casos.marcar.ejecutar(operador, id)).terceroId).toBeNull();
    const marcada = await registrar({ ...debito, conceptoId: undefined, marcarParaCuentasPorPagar: true });
    expect(marcada.terceroId).toBeNull();
  });

  it('el inverso de una anulación lo hereda', async () => {
    const { id } = await registrar({ terceroId: CLIENTE_DE_PRUEBA });

    await casos.anular.ejecutar(operador, { movimientoId: id, motivo: 'Error', fecha: '2026-01-20' });

    const todos = await casos.listar.ejecutar(operador, {});
    expect(todos.map(({ terceroId }) => terceroId)).toEqual([CLIENTE_DE_PRUEBA, CLIENTE_DE_PRUEBA]);
  });
});
