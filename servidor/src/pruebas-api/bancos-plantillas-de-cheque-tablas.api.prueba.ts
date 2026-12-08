/**
 * IC-12: lo que las migraciones 0039 de core y 0043 de Bancos agregan para las bases de cheque en capas
 * (`docs/modulos/diseno-impresion-de-cheques.md` §13.10): la semilla, los checks y las llaves compuestas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { esquemaDeFormatoDeCheque } from '../modulos/bancos/aplicacion/formatos-de-cheque/esquema-de-formato.js';
import { huellaDelFormato } from '../modulos/bancos/dominio/formatos-de-cheque/huella-del-formato.js';
import { plantillasDeFabrica } from '../modulos/bancos/dominio/formatos-de-cheque/semilla-de-plantillas.js';
import { enTransaccionQueSeDeshace, rechazoDe } from './soporte/como-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaSinSaldo } from './soporte/escenarios-de-apertura.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const huellaBuena = `v1:${'a'.repeat(64)}`;
const autor = crypto.randomUUID();
let cuenta: CuentaDePrueba;
let cuentaBancariaId = '';

interface Version {
  clave: string;
  numero: number;
  accion: string;
  motivo: string | null;
  formato: string;
  huella: string;
  autor: string | null;
}

/** Una versión de `cheque_suelto` que cumple todos los checks, con lo indicado cambiado. */
const versionNueva = (cambios: Partial<Version> = {}): Version => ({
  clave: 'cheque_suelto',
  numero: 2,
  accion: 'publicar',
  motivo: 'Se movió el beneficiario',
  formato: '{}',
  huella: huellaBuena,
  autor,
  ...cambios,
});

/** Inserta la versión como el dueño (sin RLS), con el usuario que dice `autor`: solo prueban los checks. */
const insertar = (v: Version) =>
  rechazoDe(
    { usuarioId: v.autor ?? undefined },
    `insert into bancos.versiones_de_plantillas_de_cheque (clave, numero, accion, nombre, descripcion, formato, huella, activa, motivo)
     values ($1, $2, $3, 'Nombre', 'Descripción', $4::jsonb, $5, true, $6)`,
    { parametros: [v.clave, v.numero, v.accion, v.formato, v.huella, v.motivo], comoDueno: true },
  );

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Plantillas IC12',
    usuario: 'duenoplantillasicdoce',
    modulos: ['bancos'],
  });
  cuentaBancariaId = await crearCuentaSinSaldo(cuenta.propietario);
});

describe('la semilla', () => {
  it('la versión 1 de cada base guardada es igual a la semilla del código, con su huella', async () => {
    const guardadas = await comoPropietario<Record<string, any>>(
      `select clave, numero, accion, nombre, descripcion, formato, huella, activa, motivo, creada_por
       from bancos.versiones_de_plantillas_de_cheque where numero = 1 order by clave`,
      [],
    );
    const semilla = [...plantillasDeFabrica()].sort((a, b) => a.clave.localeCompare(b.clave));

    expect(guardadas).toHaveLength(4);
    guardadas.forEach((fila, i) => {
      const { clave, nombre, descripcion, formato } = semilla[i]!;
      expect(fila).toMatchObject({ clave, nombre, descripcion, accion: 'publicar', activa: true, motivo: null });
      expect(fila.creada_por).toBeNull();
      expect(fila.formato).toEqual(formato);
      expect(fila.huella).toBe(huellaDelFormato(esquemaDeFormatoDeCheque.parse(formato)));
    });
  });
});

describe('plantillas_de_cheque y versiones_de_plantillas_de_cheque', () => {
  it('la clave debe ser de minúsculas, dígitos y guion bajo, de 3 a 40', async () => {
    for (const clave of ['Mayuscula', 'ab', '1abc', 'con-guion', `a${'b'.repeat(40)}`]) {
      const r = await rechazoDe({}, 'insert into bancos.plantillas_de_cheque (clave) values ($1)', {
        parametros: [clave],
        comoDueno: true,
      });
      expect(r?.restriccion, clave).toBe('plantillas_de_cheque_clave_valida');
    }
  });

  it('una plantilla sin versión no se puede inventar: la versión exige su plantilla', async () => {
    const r = await insertar(versionNueva({ clave: 'no_existe', numero: 1, motivo: null }));
    expect(r?.restriccion).toBe('versiones_de_plantillas_de_cheque_clave_fk');
  });

  it('la versión 1 solo puede ser «publicar»', async () => {
    const clave = await rechazoDe(
      {},
      `with p as (insert into bancos.plantillas_de_cheque (clave) values ('base_de_prueba') returning clave)
       insert into bancos.versiones_de_plantillas_de_cheque (clave, numero, accion, nombre, descripcion, formato, huella, activa)
       select clave, 1, 'inactivar', 'N', 'D', '{}', $1, false from p`,
      { parametros: [huellaBuena], comoDueno: true },
    );
    expect(clave?.restriccion).toBe('versiones_de_plantillas_la_primera_publica');
  });

  it('desde la versión 2 hacen falta el motivo y el autor', async () => {
    expect((await insertar(versionNueva({ motivo: null })))?.restriccion).toBe('versiones_de_plantillas_motivo_valido');
    expect((await insertar(versionNueva({ motivo: '   ' })))?.restriccion).toBe(
      'versiones_de_plantillas_motivo_valido',
    );
    expect((await insertar(versionNueva({ motivo: 'x'.repeat(301) })))?.restriccion).toBe(
      'versiones_de_plantillas_motivo_valido',
    );
    expect((await insertar(versionNueva({ autor: null })))?.restriccion).toBe(
      'versiones_de_plantillas_autor_desde_la_segunda',
    );
    expect(await insertar(versionNueva())).toBeNull();
  });

  it('la huella, la acción y el formato tienen forma y tamaño', async () => {
    expect((await insertar(versionNueva({ huella: 'v1:XYZ' })))?.restriccion).toBe(
      'versiones_de_plantillas_huella_valida',
    );
    expect((await insertar(versionNueva({ huella: 'a'.repeat(64) })))?.restriccion).toBe(
      'versiones_de_plantillas_huella_valida',
    );
    expect((await insertar(versionNueva({ accion: 'borrar' })))?.restriccion).toBe(
      'versiones_de_plantillas_accion_valida',
    );
    expect((await insertar(versionNueva({ formato: '[]' })))?.restriccion).toBe(
      'versiones_de_plantillas_formato_objeto',
    );
    const grande = JSON.stringify({ relleno: 'x'.repeat(16400) });
    expect((await insertar(versionNueva({ formato: grande })))?.restriccion).toBe(
      'versiones_de_plantillas_formato_pequeno',
    );
  });
});

describe('formatos_de_cheque y chequeras', () => {
  const formato = (extra: string, valor: string) =>
    rechazoDe(
      {},
      `insert into bancos.formatos_de_cheque (cuenta_id, nombre, base, version_de_base${extra})
       values ($1, 'Formato IC12', 'cheque_suelto', ${valor})`,
      { parametros: [cuenta.cuentaId], comoDueno: true },
    );

  it('la versión de la base debe existir (llave compuesta)', async () => {
    expect(await formato('', '1')).toBeNull();
    expect((await formato('', '99'))?.restriccion).toBe('formatos_de_cheque_version_de_base_fk');
  });

  it('la prueba va completa (huella, autor y fecha juntos) y la huella tiene forma', async () => {
    const huella = `'${huellaBuena}'`;
    const completa = `'${autor}', now()`;
    expect(await formato(', huella_probada, probado_por, probado_en', `1, ${huella}, ${completa}`)).toBeNull();
    const sinAutor = await formato(', huella_probada, probado_en', `1, ${huella}, now()`);
    expect(sinAutor?.restriccion).toBe('formatos_de_cheque_prueba_completa');
    const sinFecha = await formato(', huella_probada, probado_por', `1, ${huella}, '${autor}'`);
    expect(sinFecha?.restriccion).toBe('formatos_de_cheque_prueba_completa');
    const mala = await formato(', huella_probada, probado_por, probado_en', `1, 'v1:zz', ${completa}`);
    expect(mala?.restriccion).toBe('formatos_de_cheque_huella_valida');
  });

  it('los ajustes de un formato no pasan de 16 KB', async () => {
    const grande = JSON.stringify({ relleno: 'x'.repeat(16400) });
    const r = await formato(', ajustes', `1, '${grande}'::jsonb`);
    expect(r?.restriccion).toBe('formatos_de_cheque_ajustes_pequenos');
  });

  const chequera = (columnas: string, valores: string, apertura = false) =>
    rechazoDe(
      {},
      `insert into bancos.chequeras (empresa_id, cuenta_bancaria_id, serie, desde, hasta, activa, de_apertura${columnas})
       values ($1, $2, 'IC12-${crypto.randomUUID().slice(0, 8)}', 1, 10, ${!apertura}, ${apertura}${valores})`,
      { parametros: [cuenta.empresaId, cuentaBancariaId], comoDueno: true },
    );

  it('la plantilla de una chequera lleva su versión, y ambas existen', async () => {
    const con = ", 'cheque_suelto', 1";
    expect(await chequera(', plantilla_de_cheque, version_de_plantilla', con)).toBeNull();
    const sinVersion = await chequera(', plantilla_de_cheque', ", 'cheque_suelto'");
    expect(sinVersion?.restriccion).toBe('chequeras_plantilla_con_version');
    const soloVersion = await chequera(', version_de_plantilla', ', 1');
    expect(soloVersion?.restriccion).toBe('chequeras_plantilla_con_version');
    const noExiste = await chequera(', plantilla_de_cheque, version_de_plantilla', ", 'cheque_suelto', 9");
    expect(noExiste?.restriccion).toBe('chequeras_version_de_plantilla_fk');
  });

  it('el ajuste de la chequera es un objeto de hasta 16 KB y su prueba va completa', async () => {
    expect((await chequera(', ajuste_de_formato', ", '[]'::jsonb"))?.restriccion).toBe('chequeras_ajuste_objeto');
    const grande = `, '${JSON.stringify({ relleno: 'x'.repeat(16400) })}'::jsonb`;
    expect((await chequera(', ajuste_de_formato', grande))?.restriccion).toBe('chequeras_ajuste_pequeno');
    const sinAutor = await chequera(', huella_probada, probado_en', `, '${huellaBuena}', now()`);
    expect(sinAutor?.restriccion).toBe('chequeras_prueba_completa');
    const mala = await chequera(', huella_probada, probado_por, probado_en', `, 'x', '${autor}', now()`);
    expect(mala?.restriccion).toBe('chequeras_huella_valida');
  });

  it('una chequera de apertura no lleva ajuste ni prueba', async () => {
    const ajuste = await chequera(', ajuste_de_formato', `, '{"desplazamiento":{"xMm":1}}'::jsonb`, true);
    expect(ajuste?.restriccion).toBe('chequeras_apertura_sin_formato');
    const prueba = await chequera(
      ', huella_probada, probado_por, probado_en',
      `, '${huellaBuena}', '${autor}', now()`,
      true,
    );
    expect(prueba?.restriccion).toBe('chequeras_apertura_sin_formato');
    expect(await chequera('', '', true)).toBeNull();
  });
});

describe('bancos.impresiones_de_cheques', () => {
  it('gana huella y formato_probado, nulos en las impresiones anteriores', async () => {
    const columnas = await enTransaccionQueSeDeshace(
      {},
      (c) =>
        c.query<{ column_name: string; is_nullable: string }>(
          `select column_name, is_nullable from information_schema.columns
           where table_schema = 'bancos' and table_name = 'impresiones_de_cheques'
             and column_name in ('huella', 'formato_probado') order by column_name`,
        ),
      { comoDueno: true },
    );
    expect(columnas.rows).toEqual([
      { column_name: 'formato_probado', is_nullable: 'YES' },
      { column_name: 'huella', is_nullable: 'YES' },
    ]);
  });
});
