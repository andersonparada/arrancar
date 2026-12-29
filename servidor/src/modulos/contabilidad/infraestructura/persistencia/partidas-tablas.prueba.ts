/**
 * Prueba de integración contra PostgreSQL: seguridad por empresa de las partidas, sus `check`, únicos y llaves, la
 * auditoría permanente y el borrado en cascada de una empresa.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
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
  ({ a, b } = await armarBase('tablaspartidas'));
});

afterAll(async () => {
  await grupoConexiones.end();
});

const restriccionDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;

const insertarPartida = (cambios: Record<string, string | number>, empresa = a) => {
  const base = {
    id: `'${crypto.randomUUID()}'`,
    empresa_id: `'${empresa.contexto.empresaId}'`,
    tipo: "'diario'",
    estado: "'borrador'",
    fecha: "'2026-09-15'",
    ejercicio: 2026,
    mes: 9,
    glosa: "'Prueba'",
    total: 0,
    ...cambios,
  };
  return ejecutar(
    empresa.contexto,
    `insert into contabilidad.partidas (${Object.keys(base).join(', ')}) values (${Object.values(base).join(', ')})`,
  );
};

describe('seguridad por empresa', () => {
  it('cada empresa ve solo sus partidas, líneas y períodos', async () => {
    const propia = await partidaEnBorrador(a, [[a.caja, 10, 0]]);
    await partidaEnBorrador(b, [[b.caja, 10, 0]]);

    const deA = await ejecutar(a.contexto, 'select id from contabilidad.partidas');
    const lineasDeB = await ejecutar(
      a.contexto,
      `select 1 from contabilidad.lineas_de_partida where empresa_id = '${b.contexto.empresaId}'`,
    );
    const periodosDeA = await ejecutar(a.contexto, 'select empresa_id from contabilidad.periodos');

    expect(deA.map(({ id }) => id)).toContain(propia);
    expect(deA.every(({ id }) => id !== undefined)).toBe(true);
    expect(lineasDeB).toEqual([]);
    expect(new Set(periodosDeA.map(({ empresa_id: empresa }) => empresa))).toEqual(new Set([a.contexto.empresaId]));
  });

  it('no se escribe a nombre de otra empresa ni con la cuenta de otra empresa', async () => {
    await expect(insertarPartida({ empresa_id: `'${b.contexto.empresaId}'` })).rejects.toThrow();
    const id = await partidaEnBorrador(a, [[a.caja, 10, 0]]);
    const conCuentaAjena = ejecutar(
      a.contexto,
      `insert into contabilidad.lineas_de_partida (empresa_id, partida_id, numero, cuenta_id, debe, haber)
       values ('${a.contexto.empresaId}', '${id}', 9, '${b.caja}', 1, 0)`,
    );

    expect(await restriccionDe(conCuentaAjena)).toBe('lineas_de_partida_cuenta_fk');
  });
});

describe('checks de la partida', () => {
  it('el número va con el estado y con su año', async () => {
    await periodo(a);
    expect(await restriccionDe(insertarPartida({ numero: 1, anio_de_numero: 2026 }))).toBe(
      'partidas_numero_segun_estado',
    );
    const sinNumero = await partidaEnBorrador(a, [
      [a.caja, 1, 0],
      [a.banco, 0, 1],
    ]);
    const contabilizada = ejecutar(
      a.contexto,
      `update contabilidad.partidas set estado = 'contabilizada' where id = '${sinNumero}'`,
    );
    expect(await restriccionDe(contabilizada)).toBe('partidas_numero_segun_estado');
    expect(await restriccionDe(insertarPartida({ numero: 1 }))).toBe('partidas_anio_con_numero');
  });

  it('el ejercicio y el mes salen de la fecha; el 13 solo con el 31 de diciembre', async () => {
    expect(await restriccionDe(insertarPartida({ ejercicio: 2025 }))).toBe('partidas_ejercicio_de_la_fecha');
    expect(await restriccionDe(insertarPartida({ mes: 8 }))).toBe('partidas_mes_de_la_fecha');
    expect(await restriccionDe(insertarPartida({ mes: 13 }))).toBe('partidas_mes_de_la_fecha');
  });

  it('el período debe existir, la glosa no puede quedar vacía y lo automático lleva su hecho', async () => {
    expect(await restriccionDe(insertarPartida({ ejercicio: 2031, fecha: "'2031-01-10'", mes: 1 }))).toBe(
      'partidas_periodo_fk',
    );
    expect(await restriccionDe(insertarPartida({ glosa: "'  '" }))).toBe('partidas_glosa_larga');
    expect(await restriccionDe(insertarPartida({ tipo: "'automatica'" }))).toBe('partidas_automatica_con_hecho');
    expect(await restriccionDe(insertarPartida({ origen_modulo: "'bancos'" }))).toBe('partidas_origen_completo');
    expect(await restriccionDe(insertarPartida({ tipo: "'inventado'" }))).toBe('partidas_tipo_valido');
  });

  it('la anulación lleva sus tres datos y las líneas uno solo de los dos montos', async () => {
    const hecha = await partidaContabilizada(a);
    const anulada = ejecutar(a.contexto, `update contabilidad.partidas set estado = 'anulada' where id = '${hecha}'`);
    expect(await restriccionDe(anulada)).toBe('partidas_anulacion_completa');
    const id = await partidaEnBorrador(a, [[a.caja, 10, 0]]);
    const insertarLinea = (debe: number, haber: number) =>
      ejecutar(
        a.contexto,
        `insert into contabilidad.lineas_de_partida (empresa_id, partida_id, numero, cuenta_id, debe, haber)
         values ('${a.contexto.empresaId}', '${id}', ${100 + debe * 7 + haber}, '${a.caja}', ${debe}, ${haber})`,
      );
    expect(await restriccionDe(insertarLinea(5, 5))).toBe('lineas_de_partida_debe_o_haber');
    expect(await restriccionDe(insertarLinea(0, 0))).toBe('lineas_de_partida_debe_o_haber');
    expect(await restriccionDe(insertarLinea(-1, 0))).toBe('lineas_de_partida_montos_validos');
  });
});

describe('únicos', () => {
  it('el número es único por empresa y año, y una partida se reversa una sola vez', async () => {
    const primera = await partidaContabilizada(a);
    const [fila] = await ejecutar(a.contexto, `select numero from contabilidad.partidas where id = '${primera}'`);
    const otra = await partidaEnBorrador(a, [
      [a.caja, 1, 0],
      [a.banco, 0, 1],
    ]);
    const repetido = ejecutar(
      a.contexto,
      `update contabilidad.partidas set estado = 'contabilizada', numero = ${fila?.numero}, anio_de_numero = 2026 where id = '${otra}'`,
    );
    expect(await restriccionDe(repetido)).toBe('partidas_numero_unico');

    await contabilizar(a, otra);
    const reversa = (original: string) => insertarPartida({ reversa_de_id: `'${original}'` });
    await reversa(primera);
    expect(await restriccionDe(reversa(primera))).toBe('partidas_una_reversa_vigente');
  });
});

describe('auditoría permanente y borrado de la empresa', () => {
  it('la de las partidas y la de los períodos no se depura mientras exista la empresa', async () => {
    const filas = await comoPropietario<{ recurso: string }>(
      `select recurso from core.recursos_de_auditoria_permanente where recurso in ('contabilidad.partidas', 'contabilidad.periodos')`,
    );

    expect(filas.map(({ recurso }) => recurso).sort()).toEqual(['contabilidad.partidas', 'contabilidad.periodos']);
  });

  it('el dueño de la base borra una empresa con todo lo contabilizado (borrado en cascada)', async () => {
    await partidaContabilizada(b);

    await comoPropietario(`delete from core.empresas where id = '${b.contexto.empresaId}'`);

    expect(
      await comoPropietario(`select 1 from contabilidad.partidas where empresa_id = '${b.contexto.empresaId}'`),
    ).toEqual([]);
    expect(
      await comoPropietario(`select 1 from contabilidad.periodos where empresa_id = '${b.contexto.empresaId}'`),
    ).toEqual([]);
  });
});
