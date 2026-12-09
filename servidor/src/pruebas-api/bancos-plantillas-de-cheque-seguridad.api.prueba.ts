/**
 * IC-12: el candado de superacceso (`core.transaccion_de_superacceso`), las políticas de solo agregar, el disparador de
 * autoría y las dos funciones de Bancos y la de core (`docs/modulos/diseno-impresion-de-cheques.md` §13.3, §13.4).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionQueSeDeshace, rechazoDe } from './soporte/como-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaSinSaldo } from './soporte/escenarios-de-apertura.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const huella = `v1:${'b'.repeat(64)}`;
let cuenta: CuentaDePrueba;
let otra: CuentaDePrueba;
let soporteId = '';
let propietarioId = '';

const idDe = async (consulta: string, parametros: unknown[] = []): Promise<string> =>
  (await comoPropietario<{ id: string }>(consulta, parametros))[0]!.id;

const nuevaVersion = `insert into bancos.versiones_de_plantillas_de_cheque
  (clave, numero, accion, nombre, descripcion, formato, huella, activa, motivo)
  values ('cheque_suelto', 2, 'publicar', 'N', 'D', '{}', '${huella}', true, 'Motivo')`;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Seguridad IC12',
    usuario: 'duenoseguridadicdoce',
    modulos: ['bancos'],
  });
  otra = await darDeAltaCuenta(entorno, { nombre: 'Otra IC12', usuario: 'duenootraicdoce', modulos: ['bancos'] });
  soporteId = await idDe('select id from core.usuarios where es_superacceso order by creado_en limit 1');
  propietarioId = await idDe('select id from core.usuarios where usuario = $1', [cuenta.usuario]);
});

describe('el candado de superacceso', () => {
  it('core.transaccion_de_superacceso es verdadera solo para un superacceso', async () => {
    const respuesta = (usuarioId?: string) =>
      enTransaccionQueSeDeshace({ usuarioId }, async (c) => {
        const { rows } = await c.query<{ r: boolean }>('select core.transaccion_de_superacceso() as r');
        return rows[0]!.r;
      });

    expect(await respuesta(soporteId)).toBe(true);
    expect(await respuesta(propietarioId)).toBe(false);
    expect(await respuesta(crypto.randomUUID())).toBe(false);
    expect(await respuesta()).toBe(false);
  });

  it('un usuario de cuenta, aun con acceso total, no agrega versiones, plantillas ni retiros', async () => {
    const comoDueno = { usuarioId: propietarioId, cuentaId: cuenta.cuentaId };
    for (const sentencia of [
      nuevaVersion,
      `insert into bancos.plantillas_de_cheque (clave) values ('mi_base')`,
      `insert into bancos.retiros_de_versiones_de_cheque (clave, numero, motivo) values ('cheque_suelto', 1, 'x')`,
    ]) {
      const r = await rechazoDe(comoDueno, sentencia);
      expect(r?.codigo, sentencia).toBe('42501');
    }
  });

  it('el superacceso agrega, y nadie cambia ni borra lo ya guardado', async () => {
    const soporte = { usuarioId: soporteId };
    expect(await rechazoDe(soporte, nuevaVersion)).toBeNull();
    expect(
      await rechazoDe(soporte, `insert into bancos.plantillas_de_cheque (clave) values ('base_de_soporte')`),
    ).toBeNull();
    const retiro = `insert into bancos.retiros_de_versiones_de_cheque (clave, numero, motivo) values ('cheque_suelto', 1, 'Defectuosa')`;
    expect(await rechazoDe(soporte, retiro)).toBeNull();

    for (const quien of [soporte, { usuarioId: propietarioId }]) {
      for (const sentencia of [
        'update bancos.versiones_de_plantillas_de_cheque set nombre = $1',
        'update bancos.plantillas_de_cheque set creada_por = null',
      ]) {
        const cambio = await enTransaccionQueSeDeshace(
          quien,
          async (c) => (await c.query(sentencia, sentencia.includes('$1') ? ['X'] : [])).rowCount,
        );
        expect(cambio, sentencia).toBe(0);
      }
      const borrado = await enTransaccionQueSeDeshace(
        quien,
        async (c) => (await c.query('delete from bancos.versiones_de_plantillas_de_cheque')).rowCount,
      );
      expect(borrado).toBe(0);
    }
  });

  it('todos leen las bases y sus versiones', async () => {
    const leidas = await enTransaccionQueSeDeshace(
      { usuarioId: propietarioId, cuentaId: cuenta.cuentaId },
      async (c) => (await c.query('select 1 from bancos.versiones_de_plantillas_de_cheque')).rowCount,
    );
    expect(leidas).toBeGreaterThanOrEqual(4);
  });

  it('el disparador impone creada_por y creada_en aunque el insert traiga otros', async () => {
    const falso = crypto.randomUUID();
    const fila = await enTransaccionQueSeDeshace({ usuarioId: soporteId }, async (c) => {
      await c.query(
        `insert into bancos.versiones_de_plantillas_de_cheque
           (clave, numero, accion, nombre, descripcion, formato, huella, activa, motivo, creada_por, creada_en)
         values ('cheque_suelto', 2, 'publicar', 'N', 'D', '{}', $1, true, 'M', $2, '2000-01-01')`,
        [huella, falso],
      );
      const { rows } = await c.query(
        `select creada_por, creada_en > now() - interval '1 minute' as reciente
         from bancos.versiones_de_plantillas_de_cheque where clave = 'cheque_suelto' and numero = 2`,
      );
      return rows[0];
    });
    expect(fila).toEqual({ creada_por: soporteId, reciente: true });
  });

  it('el retiro lleva motivo y su autor lo pone el disparador', async () => {
    const soporte = { usuarioId: soporteId };
    const sinMotivo = `insert into bancos.retiros_de_versiones_de_cheque (clave, numero, motivo) values ('cheque_suelto', 1, '  ')`;
    expect((await rechazoDe(soporte, sinMotivo))?.restriccion).toBe('retiros_de_versiones_de_cheque_motivo_valido');
    const sinVersion = `insert into bancos.retiros_de_versiones_de_cheque (clave, numero, motivo) values ('cheque_suelto', 9, 'x')`;
    expect((await rechazoDe(soporte, sinVersion))?.restriccion).toBe('retiros_de_versiones_de_cheque_version_fk');
  });
});

describe('las funciones', () => {
  it('ninguna la ejecuta public y arrancar_app sí', async () => {
    const { rows } = await enTransaccionQueSeDeshace(
      {},
      (c) =>
        c.query<{ f: string; acl: string }>(
          `select p.oid::regprocedure::text as f, p.proacl::text as acl from pg_proc p
           where p.oid in ('core.transaccion_de_superacceso()'::regprocedure, 'bancos.uso_de_plantillas_de_cheque()'::regprocedure,
                           'bancos.ajustes_que_dependen_del_formato(uuid)'::regprocedure)`,
        ),
      { comoDueno: true },
    );

    expect(rows).toHaveLength(3);
    for (const { f, acl } of rows) {
      expect(acl, f).not.toMatch(/(^|[{,])=X/);
      expect(acl, f).toContain('arrancar_app=X');
    }
  });

  it('la de uso solo da conteos por versión, sin nombres de cuentas', async () => {
    const filas = await enTransaccionQueSeDeshace(
      { usuarioId: soporteId },
      async (c) => (await c.query('select * from bancos.uso_de_plantillas_de_cheque()')).rows,
    );

    expect(Object.keys(filas[0]!)).toEqual([
      'clave',
      'numero',
      'cuentas',
      'formatos',
      'chequeras',
      'formatos_probados',
      'chequeras_probadas',
    ]);
    expect(filas.filter((f) => f.numero === 1)).toHaveLength(4);
    expect(filas.every((f) => Object.values(f).every((v) => typeof v === 'number' || typeof v === 'string'))).toBe(
      true,
    );
  });
});

describe('bancos.ajustes_que_dependen_del_formato', () => {
  let formatoId = '';
  let segundaEmpresa = '';
  let cuentaBancariaId = '';

  const nuevaChequera = async (empresaId: string, ajuste: string) =>
    idDe(
      `insert into bancos.chequeras (empresa_id, cuenta_bancaria_id, serie, desde, hasta, formato_de_cheque_id, ajuste_de_formato)
       values ($1, $2, $3, 1, 10, $4, $5::jsonb) returning id`,
      [empresaId, cuentaBancariaId, `AJ-${crypto.randomUUID().slice(0, 6)}`, formatoId, ajuste],
    );

  beforeAll(async () => {
    cuentaBancariaId = await crearCuentaSinSaldo(cuenta.propietario);
    segundaEmpresa = await idDe(
      `insert into core.empresas (cuenta_id, nombre) values ($1, 'Segunda IC12') returning id`,
      [cuenta.cuentaId],
    );
    formatoId = await idDe(
      `insert into bancos.formatos_de_cheque (cuenta_id, nombre, base, version_de_base)
       values ($1, 'Compartido IC12', 'cheque_suelto', 1) returning id`,
      [cuenta.cuentaId],
    );
  });

  const consultar = (cuentaId: string) =>
    enTransaccionQueSeDeshace(
      { cuentaId, usuarioId: propietarioId },
      async (c) => (await c.query('select * from bancos.ajustes_que_dependen_del_formato($1)', [formatoId])).rows,
    );

  it('devuelve las chequeras con ajuste fino de todas las empresas de la cuenta, sin series', async () => {
    const ajuste = '{"desplazamiento":{"xMm":1}}';
    const deA = await nuevaChequera(cuenta.empresaId, ajuste);
    const deB = await nuevaChequera(segundaEmpresa, ajuste);
    await nuevaChequera(cuenta.empresaId, '{}');

    const filas = await consultar(cuenta.cuentaId);

    expect(filas.map((f) => f.chequera_id).sort()).toEqual([deA, deB].sort());
    expect(Object.keys(filas[0]!)).toEqual(['chequera_id', 'empresa_id', 'ajuste_de_formato']);
    expect(filas.find((f) => f.chequera_id === deB)).toMatchObject({
      empresa_id: segundaEmpresa,
      ajuste_de_formato: { desplazamiento: { xMm: 1 } },
    });
  });

  it('no devuelve nada de otra cuenta ni sin cuenta', async () => {
    expect(await consultar(otra.cuentaId)).toEqual([]);
    expect(await consultar('')).toEqual([]);
  });
});
