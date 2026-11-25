import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { AVISO_DE_INCENTIVOS_FORESTALES, AVISO_DE_LICENCIA_DEL_INAB } from '../../../dominio/avisos-de-uso.js';
import { UsoConFechasInvertidas, UsoOtroSinDetalle, UsosTraslapados } from '../../../dominio/errores-de-uso.js';
import { CicloAbierto, armarCasosDeUsos, operador, uso } from './armar-usos.soporte.js';

let { casos, avisos, eventos, usos, parcelaId } = {} as Awaited<ReturnType<typeof armarCasosDeUsos>>;

beforeEach(async () => {
  ({ casos, avisos, eventos, usos, parcelaId } = await armarCasosDeUsos());
});

describe('abrir un uso', () => {
  it('abre el primero, vigente, y anuncia el cambio', async () => {
    const ficha = await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso() });

    expect(ficha.usos).toHaveLength(1);
    expect(ficha.usos[0]).toMatchObject({ uso: 'pastoreo', desde: '2026-01-01', hasta: null });
    expect(eventos.nombres()).toEqual(['parcelas.uso_cambiado']);
    expect(eventos.publicados[0]?.datos).toMatchObject({ parcelaId, usoAnterior: null, usoNuevo: 'pastoreo' });
  });

  it('el uso nuevo cierra el vigente la víspera y pregunta a los módulos de rubro', async () => {
    await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso() });
    const ficha = await casos.abrir.ejecutar(operador, {
      parcelaId,
      solicitud: uso({ uso: 'cultivo_anual', desde: '2026-03-01' }),
    });

    expect(ficha.usos.map(({ uso: u, desde, hasta }) => [u, desde, hasta])).toEqual([
      ['cultivo_anual', '2026-03-01', null],
      ['pastoreo', '2026-01-01', '2026-02-28'],
    ]);
    expect(avisos.recibidos).toContain('cerrar_uso:pastoreo:2026-02-28');
    expect(eventos.publicados[1]?.datos).toMatchObject({ usoAnterior: 'pastoreo', usoNuevo: 'cultivo_anual' });
  });

  it('no abre uno que empieza el mismo día que el vigente ni antes', async () => {
    await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso({ desde: '2026-03-01' }) });

    const mismoDia = casos.abrir.ejecutar(operador, {
      parcelaId,
      solicitud: uso({ uso: 'bosque', desde: '2026-03-01' }),
    });
    const antes = casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso({ uso: 'bosque', desde: '2026-02-01' }) });

    await expect(mismoDia).rejects.toThrow(UsosTraslapados);
    await expect(antes).rejects.toThrow(UsosTraslapados);
    expect((await usos.listar(parcelaId)).length).toBe(1);
  });

  it('un período histórico no toca el vigente, pero no puede traslaparlo', async () => {
    await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso({ desde: '2026-01-01' }) });
    const ficha = await casos.abrir.ejecutar(operador, {
      parcelaId,
      solicitud: uso({ uso: 'bosque', desde: '2020-01-01', hasta: '2025-12-31' }),
    });
    const traslapado = casos.abrir.ejecutar(operador, {
      parcelaId,
      solicitud: uso({ uso: 'bosque', desde: '2025-06-01', hasta: '2026-02-01' }),
    });

    expect(ficha.usos.find(({ uso: u }) => u === 'pastoreo')?.hasta).toBeNull();
    await expect(traslapado).rejects.toThrow(UsosTraslapados);
  });

  it('«otro» sin detalle y fechas invertidas se rechazan', async () => {
    await expect(casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso({ uso: 'otro' }) })).rejects.toThrow(
      UsoOtroSinDetalle,
    );
    const invertido = uso({ desde: '2026-05-01', hasta: '2026-04-01' });
    await expect(casos.abrir.ejecutar(operador, { parcelaId, solicitud: invertido })).rejects.toThrow(
      UsoConFechasInvertidas,
    );
  });

  it('una parcela que no existe no se encuentra', async () => {
    const abrir = casos.abrir.ejecutar(operador, { parcelaId: randomUUID(), solicitud: uso() });

    await expect(abrir).rejects.toThrow(RecursoNoEncontrado);
  });

  it('si un módulo de rubro no deja cerrar el uso vigente, no queda nada abierto', async () => {
    await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso() });
    avisos.rechazarCon = new CicloAbierto('Hay un ciclo abierto.');

    const abrir = casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso({ uso: 'bosque', desde: '2026-03-01' }) });

    await expect(abrir).rejects.toThrow(CicloAbierto);
    expect((await usos.listar(parcelaId)).map(({ uso: u }) => u)).toEqual(['pastoreo']);
  });
});

describe('aviso del INAB', () => {
  it('al salir de un bosque avisa de la licencia y no bloquea', async () => {
    await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso({ uso: 'bosque' }) });
    const ficha = await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso({ desde: '2026-06-01' }) });

    expect(ficha.usos[0]?.avisos).toEqual([AVISO_DE_LICENCIA_DEL_INAB]);
    expect(ficha.usos[1]?.avisos).toEqual([]);
  });

  it('al salir de una plantación forestal añade los incentivos; con el número de licencia, solo eso', async () => {
    await casos.abrir.ejecutar(operador, { parcelaId, solicitud: uso({ uso: 'plantacion_forestal' }) });
    const ficha = await casos.abrir.ejecutar(operador, {
      parcelaId,
      solicitud: uso({ uso: 'cultivo_anual', desde: '2026-06-01', licenciaInab: 'INAB-2026-15' }),
    });

    expect(ficha.usos[0]?.avisos).toEqual([AVISO_DE_INCENTIVOS_FORESTALES]);
  });
});
