import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { UsoConFechasInvertidas, UsosTraslapados } from '../../../dominio/errores-de-uso.js';
import { ParcelaConRegistros } from '../../../dominio/errores-de-parcela.js';
import { CicloAbierto, armarCasosDeUsos, operador, uso } from './armar-usos.soporte.js';

let { casos, auditoria, avisos, eventos, usos, parcelaId } = {} as Awaited<ReturnType<typeof armarCasosDeUsos>>;

beforeEach(async () => {
  ({ casos, auditoria, avisos, eventos, usos, parcelaId } = await armarCasosDeUsos());
});

describe('cerrar un uso', () => {
  it('fija el último día y deja la parcela sin uso vigente', async () => {
    const abierto = (await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso() })).usos[0]!;

    const ficha = await casos.cerrar.ejecutar(operador, { usoId: abierto.id, solicitud: { hasta: '2026-06-30' } });

    expect(ficha.usos[0]?.hasta).toBe('2026-06-30');
    expect(avisos.recibidos).toContain('cerrar_uso:pastoreo:2026-06-30');
    expect(eventos.publicados.at(-1)?.datos).toMatchObject({
      usoAnterior: 'pastoreo',
      usoNuevo: null,
      desde: '2026-07-01',
    });
    expect(auditoria.entradas).toHaveLength(0);
  });

  it('corregir un cierre deja en la auditoría cómo estaba; la misma fecha no hace nada', async () => {
    const abierto = (await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso() })).usos[0]!;
    await casos.cerrar.ejecutar(operador, { usoId: abierto.id, solicitud: { hasta: '2026-06-30' } });
    const publicados = eventos.publicados.length;

    await casos.cerrar.ejecutar(operador, { usoId: abierto.id, solicitud: { hasta: '2026-06-30' } });
    await casos.cerrar.ejecutar(operador, { usoId: abierto.id, solicitud: { hasta: '2026-05-31' } });

    expect(eventos.publicados.length).toBe(publicados + 1);
    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({ recurso: 'parcelas.usos', accion: 'corregir' });
    expect(auditoria.entradas[0]?.anterior).toMatchObject({ hasta: '2026-06-30' });
  });

  it('no cierra antes de empezar ni alarga sobre el período siguiente', async () => {
    const primero = (await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso() })).usos[0]!;
    await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso({ uso: 'bosque', desde: '2026-03-01' }) });

    const antes = casos.cerrar.ejecutar(operador, { usoId: primero.id, solicitud: { hasta: '2025-12-31' } });
    const alargado = casos.cerrar.ejecutar(operador, { usoId: primero.id, solicitud: { hasta: '2026-03-01' } });

    await expect(antes).rejects.toThrow(UsoConFechasInvertidas);
    await expect(alargado).rejects.toThrow(UsosTraslapados);
  });
});

describe('eliminar un uso', () => {
  it('lo quita, deja en la auditoría cómo estaba y pregunta si era el vigente', async () => {
    const abierto = (await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso() })).usos[0]!;

    const ficha = await casos.eliminar.ejecutar(operador, abierto.id);

    expect(ficha.usos).toHaveLength(0);
    expect(avisos.recibidos).toContain('cerrar_uso:pastoreo:2025-12-31');
    expect(auditoria.entradas[0]).toMatchObject({ recurso: 'parcelas.usos', accion: 'eliminar' });
    expect(auditoria.entradas[0]?.anterior).toMatchObject({ id: abierto.id, uso: 'pastoreo' });
    expect(eventos.publicados.at(-1)?.datos).toMatchObject({ usoAnterior: 'pastoreo', usoNuevo: null });
  });

  it('un módulo de rubro puede impedirlo y entonces el uso sigue ahí', async () => {
    const abierto = (await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso() })).usos[0]!;
    avisos.rechazarCon = new CicloAbierto('Hay un ciclo abierto.');

    await expect(casos.eliminar.ejecutar(operador, abierto.id)).rejects.toThrow(CicloAbierto);
    expect(await usos.hay(parcelaId)).toBe(true);
  });

  it('un uso que no existe no se encuentra', async () => {
    await expect(casos.eliminar.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('el uso y la parcela', () => {
  it('una parcela con usos no se elimina', async () => {
    await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso() });

    await expect(casos.eliminarParcela.ejecutar(operador, parcelaId)).rejects.toThrow(ParcelaConRegistros);
  });

  it('inactivar la parcela termina su uso vigente ese día', async () => {
    await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso() });

    await casos.inactivar.ejecutar(operador, { parcelaId, fecha: '2026-09-30' });

    expect((await usos.listar(parcelaId))[0]?.hasta).toBe('2026-09-30');
    expect(eventos.publicados.at(-1)?.datos).toMatchObject({ usoNuevo: null, desde: '2026-10-01' });
  });

  it('la orden del mediador dice el uso que regía en la fecha y si estaba cedida', async () => {
    await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso({ uso: 'otro', detalle: 'Apiario' }) });
    await casos.abrir.ejecutar(operador, {
      parcelaId,
      solicitud: uso({ uso: 'cedida_a_terceros', desde: '2026-06-01' }),
    });

    const enero = await casos.enFecha.ejecutar({ parcelaId, fecha: '2026-02-15' });
    const julio = await casos.enFecha.ejecutar({ parcelaId, fecha: '2026-07-01' });
    const antes = await casos.enFecha.ejecutar({ parcelaId, fecha: '2025-12-31' });

    expect(enero).toMatchObject({ uso: 'otro', detalleDeUso: 'Apiario', cedidaATerceros: false });
    expect(julio).toMatchObject({ uso: 'cedida_a_terceros', cedidaATerceros: true });
    expect(antes).toMatchObject({ uso: null, detalleDeUso: null, cedidaATerceros: false });
  });
});
