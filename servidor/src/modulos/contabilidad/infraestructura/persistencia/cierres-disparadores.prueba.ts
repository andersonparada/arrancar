/** CA-6b: lo que la base impide del cierre anual aunque el código falle, como la aplicación (§10, casos 14 y 15). */
import { beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { insertarConstancia, partidaDelCierre, sinDisparadores } from './cierres-en-base.soporte.js';
import {
  armarBase,
  comoPropietario,
  contabilizar,
  ejecutar,
  errorDePostgres,
  partidaContabilizada,
  partidaEnBorrador,
  periodo,
  type EmpresaDePrueba,
} from './partidas-en-base.soporte.js';

let a: EmpresaDePrueba;
let b: EmpresaDePrueba;

beforeAll(async () => {
  ({ a, b } = await armarBase('cierresdisparadores'));
});

const mensajeDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.message;

/** Varias sentencias en una sola transacción de la aplicación: lo diferido se revisa al confirmarla. */
const juntas = (empresa: EmpresaDePrueba, ...sentencias: string[]) =>
  enTransaccionSegura(empresa.contexto, async (tx) => {
    for (const texto of sentencias) await tx.execute(sql.raw(texto));
  });

const periodo13 = (empresa: EmpresaDePrueba, ejercicio: number) =>
  ejecutar(
    empresa.contexto,
    `insert into contabilidad.periodos (empresa_id, ejercicio, mes, desde, hasta)
     values ('${empresa.contexto.empresaId}', ${ejercicio}, 13, '${ejercicio}-12-31', '${ejercicio}-12-31')
     on conflict do nothing`,
  );

const cerrar13 = (ejercicio: number) =>
  `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now() where ejercicio = ${ejercicio} and mes = 13`;
const abrir13 = (ejercicio: number) =>
  `update contabilidad.periodos set estado = 'abierto', cerrado_en = null where ejercicio = ${ejercicio} and mes = 13`;
const anularConstancia = (ejercicio: number) =>
  `update contabilidad.cierres_de_ejercicio set anulado_en = now(), anulado_por = creado_por,
     motivo_de_anulacion = 'Reapertura' where ejercicio = ${ejercicio} and anulado_en is null`;
const anularPartida = (id: string) =>
  `update contabilidad.partidas set estado = 'anulada', anulada_en = now(), anulada_por = creado_por,
     motivo_de_anulacion = 'Reapertura' where id = '${id}'`;

describe('lo que nace', () => {
  it('un período nace abierto y una partida en borrador', async () => {
    // El mensaje se recoge de una vez: el rechazo puede llegar antes de que se revise.
    const cerrado = mensajeDe(
      ejecutar(
        a.contexto,
        `insert into contabilidad.periodos (empresa_id, ejercicio, mes, desde, hasta, estado, cerrado_en)
         values ('${a.contexto.empresaId}', 2001, 13, '2001-12-31', '2001-12-31', 'cerrado', now())`,
      ),
    );
    await periodo(a);
    const contabilizada = ejecutar(
      a.contexto,
      `insert into contabilidad.partidas
         (empresa_id, tipo, estado, fecha, ejercicio, mes, glosa, total, numero, anio_de_numero)
       values ('${a.contexto.empresaId}', 'cierre', 'contabilizada', '2026-09-15', 2026, 9, 'Prueba', 0, 999, 2026)`,
    );

    expect(await cerrado).toBe('Un período nace abierto');
    expect(await mensajeDe(contabilizada)).toBe('Una partida nace en borrador');
  });

  it('un período no se borra', async () => {
    await periodo(a, 2002, 1);

    expect(await mensajeDe(ejecutar(a.contexto, 'delete from contabilidad.periodos where ejercicio = 2002'))).toBe(
      'Un período contable no se borra',
    );
  });
});

describe('las cuentas inactivas', () => {
  const conInactiva = async (tipo: string, fecha: string) => {
    const id = await partidaEnBorrador(
      a,
      [
        [a.inactiva, 5, 0],
        [a.banco, 0, 5],
      ],
      { fecha },
    );
    await ejecutar(a.contexto, `update contabilidad.partidas set tipo = '${tipo}' where id = '${id}'`);
    return contabilizar(a, id);
  };

  it('solo las saldan el cierre y el traslado', async () => {
    expect(await mensajeDe(conInactiva('diario', '2026-09-16'))).toBe(
      'Las líneas solo usan cuentas de detalle y activas',
    );
    await expect(conInactiva('traslado', '2026-09-17')).resolves.toBeDefined();
  });
});

describe('el período de cierre y la constancia', () => {
  it('el 13 no se cierra sin constancia, ni hay constancia con el 13 abierto', async () => {
    await periodo13(a, 2010);

    expect(await mensajeDe(juntas(a, cerrar13(2010)))).toContain('si y solo si hay constancia vigente');
    expect(await mensajeDe(juntas(a, insertarConstancia(a, { ejercicio: 2010 })))).toContain(
      'si y solo si hay constancia vigente',
    );
    await expect(juntas(a, cerrar13(2010), insertarConstancia(a, { ejercicio: 2010 }))).resolves.toBeUndefined();
    expect(await mensajeDe(juntas(a, abrir13(2010)))).toContain('si y solo si');
    await expect(juntas(a, anularConstancia(2010), abrir13(2010))).resolves.toBeUndefined();
  });

  it('el 13 no se cierra con cuentas de resultados con saldo', async () => {
    await comoPropietario(`update contabilidad.cuentas set tipo = 'resultados' where id = '${b.banco}'`);
    const id = await partidaEnBorrador(b, [
      [b.caja, 5, 0],
      [b.banco, 0, 5],
    ]);
    await contabilizar(b, id);
    await periodo13(b, 2026);
    await sinDisparadores(
      `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now()
        where empresa_id = '${b.contexto.empresaId}' and ejercicio = 2026 and mes < 13`,
    );

    const cierre = juntas(b, cerrar13(2026), insertarConstancia(b));

    expect(await mensajeDe(cierre)).toBe('El período de cierre se cierra con las cuentas de resultados en cero');
  });

  it('cita solo partidas de la empresa, del tipo y del año que toca', async () => {
    const deB = await partidaDelCierre(b, 'cierre', 2012);
    const corriente = await partidaContabilizada(a);
    const traslado = await partidaDelCierre(a, 'traslado', 2012);

    for (const citas of [{ cierre: deB }, { cierre: corriente }, { cierre: traslado }, { traslado: corriente }]) {
      const constancia = ejecutar(a.contexto, insertarConstancia(a, { ejercicio: 2012, ...citas }));
      expect(await mensajeDe(constancia)).toMatch(/^La constancia cita/);
    }
    const delMismoAnio = ejecutar(a.contexto, insertarConstancia(a, { ejercicio: 2013, traslado }));
    expect(await mensajeDe(delMismoAnio)).toBe('La constancia cita un traslado contabilizado de un año posterior');
  });

  it('no se borra ni se cambia; anulada, sus partidas ya se anulan; definitivo el 13, no', async () => {
    await periodo13(a, 2014);
    const traslado = await partidaDelCierre(a, 'traslado', 2014);
    await juntas(a, cerrar13(2014), insertarConstancia(a, { ejercicio: 2014, traslado }));
    const solo = (texto: string) => mensajeDe(ejecutar(a.contexto, texto));

    expect(await solo('delete from contabilidad.cierres_de_ejercicio where ejercicio = 2014')).toBe(
      'La constancia de un cierre no se borra',
    );
    expect(await solo('update contabilidad.cierres_de_ejercicio set resultado = 1 where ejercicio = 2014')).toBe(
      'La constancia de un cierre solo se anula, una vez',
    );
    expect(await solo(anularPartida(traslado))).toBe('La partida es de un año cerrado: se anula al reabrir el año');
    await expect(juntas(a, anularConstancia(2014), abrir13(2014), anularPartida(traslado))).resolves.toBeUndefined();
  });

  it('con el 13 definitivo el cierre no se anula', async () => {
    await periodo13(a, 2018);
    await juntas(a, cerrar13(2018), insertarConstancia(a, { ejercicio: 2018 }));
    await ejecutar(
      a.contexto,
      `update contabilidad.periodos set estado = 'definitivo', definitivo_por = 'cierre_de_ejercicio'
        where ejercicio = 2018 and mes = 13`,
    );

    expect(await mensajeDe(juntas(a, anularConstancia(2018)))).toBe('El cierre de un año definitivo no se anula');
  });
});

describe('borrar una empresa', () => {
  it('se lleva en cascada sus períodos, sus partidas y sus constancias', async () => {
    await periodo13(a, 2016);
    const traslado = await partidaDelCierre(a, 'traslado', 2016);
    await juntas(a, cerrar13(2016), insertarConstancia(a, { ejercicio: 2016, traslado }));

    await comoPropietario(`delete from core.empresas where id = '${a.contexto.empresaId}'`);

    for (const tabla of ['periodos', 'partidas', 'cierres_de_ejercicio']) {
      const restos = await comoPropietario(
        `select 1 from contabilidad.${tabla} where empresa_id = '${a.contexto.empresaId}'`,
      );
      expect(restos, tabla).toEqual([]);
    }
  });
});
