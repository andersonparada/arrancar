/**
 * Prueba de integración contra PostgreSQL: los disparadores de las partidas con SQL directo, sin pasar por el dominio
 * (la base garantiza las reglas aunque el código falle).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import {
  armarBase,
  contabilizar,
  ejecutar,
  errorDePostgres,
  partidaContabilizada,
  partidaEnBorrador,
  periodo,
  type EmpresaDePrueba,
} from './partidas-en-base.soporte.js';

let a: EmpresaDePrueba;

beforeAll(async () => {
  ({ a } = await armarBase('disparadorespartidas'));
});

afterAll(async () => {
  await grupoConexiones.end();
});

const mensajeDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.message;

describe('lineas_solo_en_borrador', () => {
  it('las líneas se escriben, cambian y borran mientras la partida es borrador', async () => {
    const id = await partidaEnBorrador(a, [[a.caja, 100, 0]]);

    await ejecutar(a.contexto, `update contabilidad.lineas_de_partida set debe = 120 where partida_id = '${id}'`);
    await ejecutar(a.contexto, `delete from contabilidad.lineas_de_partida where partida_id = '${id}'`);

    expect(
      await ejecutar(a.contexto, `select 1 from contabilidad.lineas_de_partida where partida_id = '${id}'`),
    ).toEqual([]);
  });

  it('con la partida contabilizada ya no se inserta, cambia ni borra ninguna línea', async () => {
    const id = await partidaContabilizada(a);
    const sentencias = [
      `insert into contabilidad.lineas_de_partida (empresa_id, partida_id, numero, cuenta_id, debe, haber)
       values ('${a.contexto.empresaId}', '${id}', 3, '${a.caja}', 5, 0)`,
      `update contabilidad.lineas_de_partida set debe = 1 where partida_id = '${id}' and numero = 1`,
      `delete from contabilidad.lineas_de_partida where partida_id = '${id}'`,
    ];

    for (const sentencia of sentencias) {
      expect(await mensajeDe(ejecutar(a.contexto, sentencia))).toMatch(/solo se tocan mientras es borrador/);
    }
  });
});

describe('partida_al_contabilizar', () => {
  it('rechaza la partida con una sola línea o con el Debe distinto del Haber', async () => {
    const sola = await partidaEnBorrador(a, [[a.caja, 100, 0]]);
    const descuadrada = await partidaEnBorrador(a, [
      [a.caja, 100, 0],
      [a.banco, 0, 90],
    ]);

    expect(await mensajeDe(contabilizar(a, sola))).toMatch(/al menos dos líneas/);
    expect(await mensajeDe(contabilizar(a, descuadrada))).toMatch(/no son iguales/);
  });

  it('rechaza un total distinto de la suma del Debe', async () => {
    const id = await partidaEnBorrador(
      a,
      [
        [a.caja, 100, 0],
        [a.banco, 0, 100],
      ],
      { total: 99 },
    );

    expect(await mensajeDe(contabilizar(a, id))).toMatch(/total de la partida/);
  });

  it('rechaza cuentas de mayor o inactivas', async () => {
    const mayor = await partidaEnBorrador(a, [
      [a.mayor, 100, 0],
      [a.banco, 0, 100],
    ]);
    const inactiva = await partidaEnBorrador(a, [
      [a.caja, 100, 0],
      [a.inactiva, 0, 100],
    ]);

    expect(await mensajeDe(contabilizar(a, mayor))).toMatch(/cuentas de detalle y activas/);
    expect(await mensajeDe(contabilizar(a, inactiva))).toMatch(/cuentas de detalle y activas/);
  });

  it('rechaza un período que no está abierto', async () => {
    const id = await partidaEnBorrador(
      a,
      [
        [a.caja, 100, 0],
        [a.banco, 0, 100],
      ],
      { fecha: '2026-03-10' },
    );
    await ejecutar(
      a.contexto,
      `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now() where ejercicio = 2026 and mes = 3`,
    );

    expect(await mensajeDe(contabilizar(a, id))).toMatch(/período de la partida no está abierto/);
  });

  it('contabiliza la partida cuadrada', async () => {
    const id = await partidaContabilizada(a);

    const [fila] = await ejecutar(a.contexto, `select estado, numero from contabilidad.partidas where id = '${id}'`);
    expect(fila).toMatchObject({ estado: 'contabilizada' });
    expect(fila?.numero).toBeGreaterThan(0);
  });
});

describe('partida_inmutable', () => {
  it('una contabilizada no cambia su glosa, fecha, tipo ni número', async () => {
    const id = await partidaContabilizada(a);

    for (const cambio of ["glosa = 'Otra'", "fecha = '2026-09-16'", "tipo = 'ajuste'", 'numero = 9999', 'total = 5']) {
      expect(
        await mensajeDe(ejecutar(a.contexto, `update contabilidad.partidas set ${cambio} where id = '${id}'`)),
      ).toMatch(/no se modifica/);
    }
  });

  it('pasa a anulada con sus tres datos y solo con el período abierto; la anulada ya no cambia', async () => {
    const id = await partidaContabilizada(a);
    const anular = `update contabilidad.partidas set estado = 'anulada', anulada_en = now(),
      anulada_por = '${a.contexto.usuarioId}', motivo_de_anulacion = 'Error' where id = '${id}'`;

    await ejecutar(a.contexto, anular);

    const [fila] = await ejecutar(a.contexto, `select estado, numero from contabilidad.partidas where id = '${id}'`);
    expect(fila).toMatchObject({ estado: 'anulada' });
    expect(
      await mensajeDe(ejecutar(a.contexto, `update contabilidad.partidas set glosa = 'x' where id = '${id}'`)),
    ).toMatch(/anulada no se modifica/);
  });

  it('al anular no se cambia nada más, y con el período cerrado se reversa', async () => {
    const id = await partidaContabilizada(a);
    const masQueLaAnulacion = `update contabilidad.partidas set estado = 'anulada', glosa = 'Otra', anulada_en = now(),
      anulada_por = '${a.contexto.usuarioId}', motivo_de_anulacion = 'Error' where id = '${id}'`;
    expect(await mensajeDe(ejecutar(a.contexto, masQueLaAnulacion))).toMatch(/solo cambian los datos de la anulación/);

    await ejecutar(
      a.contexto,
      `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now() where ejercicio = 2026 and mes = 9`,
    );
    const soloAnular = `update contabilidad.partidas set estado = 'anulada', anulada_en = now(),
      anulada_por = '${a.contexto.usuarioId}', motivo_de_anulacion = 'Error' where id = '${id}'`;
    expect(await mensajeDe(ejecutar(a.contexto, soloAnular))).toMatch(/se reversa en vez de anular/);
    await ejecutar(
      a.contexto,
      `update contabilidad.periodos set estado = 'abierto', cerrado_en = null where ejercicio = 2026 and mes = 9`,
    );
  });

  it('un borrador no pasa a anulada y una contabilizada no vuelve a borrador', async () => {
    const borrador = await partidaEnBorrador(a, [[a.caja, 1, 0]]);
    const anulada = `update contabilidad.partidas set estado = 'anulada', numero = 1, anio_de_numero = 2026, anulada_en = now(),
      anulada_por = '${a.contexto.usuarioId}', motivo_de_anulacion = 'x' where id = '${borrador}'`;
    const contabilizada = await partidaContabilizada(a);

    expect(await mensajeDe(ejecutar(a.contexto, anulada))).toMatch(/Solo se anula una partida contabilizada/);
    expect(
      await mensajeDe(
        ejecutar(
          a.contexto,
          `update contabilidad.partidas set estado = 'borrador', numero = null, anio_de_numero = null where id = '${contabilizada}'`,
        ),
      ),
    ).toMatch(/solo pasa a anulada/);
  });
});

describe('número de Diario (P-3 b)', () => {
  const poner = (id: string, valor: string) =>
    ejecutar(a.contexto, `update contabilidad.partidas set numero_de_diario = ${valor} where id = '${id}'`);
  const numeroDe = async (id: string) =>
    (await ejecutar(a.contexto, `select numero_de_diario from contabilidad.partidas where id = '${id}'`))[0]!
      .numero_de_diario;

  it('una contabilizada recibe el número de Diario y lo pierde, pero no lo cambia por otro', async () => {
    const id = await partidaContabilizada(a);

    await poner(id, '7');
    expect(await numeroDe(id)).toBe(7);
    expect(await mensajeDe(poner(id, '8'))).toMatch(/no se modifica/);
    await poner(id, 'null');
    expect(await numeroDe(id)).toBeNull();
  });

  it('al ponerlo no se puede cambiar nada más a la vez', async () => {
    const id = await partidaContabilizada(a);

    const conOtroCambio = `update contabilidad.partidas set numero_de_diario = 3, glosa = 'Otra' where id = '${id}'`;

    expect(await mensajeDe(ejecutar(a.contexto, conOtroCambio))).toMatch(/no se modifica/);
  });

  it('una anulada también conserva su lugar en el Diario, y un borrador no lo recibe', async () => {
    const id = await partidaContabilizada(a);
    await ejecutar(
      a.contexto,
      `update contabilidad.partidas set estado = 'anulada', anulada_en = now(),
       anulada_por = '${a.contexto.usuarioId}', motivo_de_anulacion = 'Error' where id = '${id}'`,
    );
    const borrador = await partidaEnBorrador(a, [[a.caja, 1, 0]]);

    await poner(id, '4');
    expect(await numeroDe(id)).toBe(4);
    expect(await mensajeDe(poner(borrador, '1'))).toMatch(/partidas_diario_solo_con_numero/);
  });

  it('en un período definitivo el número de Diario no se pone ni se quita', async () => {
    await periodo(a, 2024, 2);
    const id = await partidaEnBorrador(
      a,
      [
        [a.caja, 100, 0],
        [a.banco, 0, 100],
      ],
      { fecha: '2024-02-10' },
    );
    await contabilizar(a, id);
    await poner(id, '11');
    await ejecutar(
      a.contexto,
      `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now() where ejercicio = 2024 and mes = 2`,
    );
    await ejecutar(
      a.contexto,
      `update contabilidad.periodos set estado = 'definitivo', definitivo_por = 'cierre_de_ejercicio' where ejercicio = 2024 and mes = 2`,
    );

    expect(await mensajeDe(poner(id, 'null'))).toMatch(/no se renumera/);
    expect(await numeroDe(id)).toBe(11);
  });

  it('el número es único dentro del ejercicio de la empresa', async () => {
    const primera = await partidaContabilizada(a);
    const segunda = await partidaContabilizada(a);
    await poner(primera, '90');

    expect(await mensajeDe(poner(segunda, '90'))).toMatch(/partidas_numero_de_diario_unico/);
    await poner(primera, 'null');
  });
});

describe('partida_solo_se_borra_en_borrador', () => {
  it('se borra el borrador con sus líneas, y la contabilizada o anulada no', async () => {
    const borrador = await partidaEnBorrador(a, [[a.caja, 1, 0]]);
    const contabilizada = await partidaContabilizada(a);

    await ejecutar(a.contexto, `delete from contabilidad.partidas where id = '${borrador}'`);

    expect(
      await ejecutar(a.contexto, `select 1 from contabilidad.lineas_de_partida where partida_id = '${borrador}'`),
    ).toEqual([]);
    expect(
      await mensajeDe(ejecutar(a.contexto, `delete from contabilidad.partidas where id = '${contabilizada}'`)),
    ).toMatch(/se anula o se reversa/);
  });
});

describe('periodo_al_cambiar', () => {
  it('un período definitivo no se modifica', async () => {
    const empresa = a;
    await periodo(empresa, 2026, 5);
    for (const cambio of [`estado = 'cerrado'`, `estado = 'definitivo', definitivo_por = 'cierre_de_ejercicio'`]) {
      const sql = `update contabilidad.periodos set ${cambio}, cerrado_en = now() where mes = 5`;
      await ejecutar(empresa.contexto, sql);
    }

    const reabrir = `update contabilidad.periodos set estado = 'abierto', definitivo_por = null, cerrado_en = null where ejercicio = 2026 and mes = 5`;
    expect(await mensajeDe(ejecutar(empresa.contexto, reabrir))).toMatch(/definitivo no se modifica/);
  });

  it('no se cierra un mes con uno anterior del mismo ejercicio abierto', async () => {
    await periodo(a, 2025, 1);
    await periodo(a, 2025, 2);
    const cerrar = (mes: number) =>
      ejecutar(
        a.contexto,
        `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now() where ejercicio = 2025 and mes = ${mes}`,
      );

    expect(await mensajeDe(cerrar(2))).toMatch(/Cierre primero los meses anteriores/);
    await cerrar(1);
    await cerrar(2);
  });
});
