/**
 * Prueba de integración contra PostgreSQL: seguridad por empresa de las impresiones y los folios, sus `check`, el único
 * de folios vigentes, la llave del período a la impresión y la auditoría permanente.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import {
  armarBase,
  comoPropietario,
  ejecutar,
  errorDePostgres,
  periodo,
  type EmpresaDePrueba,
} from './partidas-en-base.soporte.js';

let a: EmpresaDePrueba;
let b: EmpresaDePrueba;

beforeAll(async () => {
  ({ a, b } = await armarBase('tablasimpresiones'));
});

afterAll(async () => {
  await grupoConexiones.end();
});

const restriccionDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;

async function archivoDe(empresa: EmpresaDePrueba): Promise<string> {
  const [archivo] = await comoPropietario<{ id: string }>(
    `insert into core.archivos (empresa_id, ruta_original, clase, tipo_mime, tamano_bytes)
     values ('${empresa.contexto.empresaId}', 'libro.pdf', 'documento', 'application/pdf', 10) returning id`,
  );
  return archivo!.id;
}

async function insertarImpresion(empresa: EmpresaDePrueba, cambios: Record<string, string | number> = {}) {
  const base = {
    empresa_id: `'${empresa.contexto.empresaId}'`,
    libro: "'diario'",
    ejercicio: 2026,
    desde_mes: 1,
    hasta_mes: 3,
    modo: "'detallado'",
    folio_desde: 1,
    folio_hasta: 2,
    paginas: 2,
    archivo_id: `'${await archivoDe(empresa)}'`,
    version_de_plantilla: 1,
    ...cambios,
  };
  return ejecutar(
    empresa.contexto,
    `insert into contabilidad.impresiones (${Object.keys(base).join(', ')})
     values (${Object.values(base).join(', ')}) returning id`,
  );
}

describe('seguridad por empresa', () => {
  it('cada empresa ve solo sus impresiones y sus folios', async () => {
    await insertarImpresion(a);
    await insertarImpresion(b);
    await ejecutar(
      a.contexto,
      `insert into contabilidad.folios (empresa_id, libro) values ('${a.contexto.empresaId}', 'diario')`,
    );

    expect(await ejecutar(a.contexto, 'select empresa_id from contabilidad.impresiones')).toHaveLength(1);
    expect(await ejecutar(b.contexto, 'select 1 from contabilidad.folios')).toEqual([]);
  });

  it('no se escribe a nombre de otra empresa', async () => {
    await expect(insertarImpresion(a, { empresa_id: `'${b.contexto.empresaId}'` })).rejects.toThrow();
  });
});

describe('impresiones: reglas de la tabla', () => {
  it('las páginas son los folios que gastó', async () => {
    expect(await restriccionDe(insertarImpresion(a, { folio_desde: 10, folio_hasta: 12, paginas: 2 }))).toBe(
      'impresiones_paginas_cuadran',
    );
  });

  it('los meses van de 1 a 13 y en orden, y el resumido es solo del Diario y lleva su anexo', async () => {
    expect(
      await restriccionDe(insertarImpresion(a, { desde_mes: 5, hasta_mes: 3, folio_desde: 20, folio_hasta: 21 })),
    ).toBe('impresiones_meses_validos');
    expect(await restriccionDe(insertarImpresion(a, { modo: "'resumido'", folio_desde: 30, folio_hasta: 31 }))).toBe(
      'impresiones_anexo_si_resumido',
    );
    expect(
      await restriccionDe(
        insertarImpresion(a, {
          libro: "'mayor'",
          modo: "'resumido'",
          anexo_archivo_id: `'${await archivoDe(a)}'`,
          folio_desde: 40,
          folio_hasta: 41,
        }),
      ),
    ).toBe('impresiones_resumido_solo_en_el_diario');
  });

  it('anular exige la constancia y el motivo juntos', async () => {
    expect(await restriccionDe(insertarImpresion(a, { anulada_en: 'now()', folio_desde: 50, folio_hasta: 51 }))).toBe(
      'impresiones_constancia_si_anulada',
    );
  });

  it('un folio no se repite en el libro mientras la impresión siga vigente, y al anularla queda libre', async () => {
    const [primera] = await insertarImpresion(a, { libro: "'mayor'", folio_desde: 100, folio_hasta: 101 });
    expect(await restriccionDe(insertarImpresion(a, { libro: "'mayor'", folio_desde: 100, folio_hasta: 101 }))).toBe(
      'impresiones_folio_unico',
    );

    await ejecutar(
      a.contexto,
      `update contabilidad.impresiones set anulada_en = now(), motivo = 'Hoja dañada',
         constancia_archivo_id = '${await archivoDe(a)}' where id = '${primera!.id}'`,
    );

    expect(
      await restriccionDe(insertarImpresion(a, { libro: "'mayor'", folio_desde: 100, folio_hasta: 101 })),
    ).toBeUndefined();
  });

  it('el período definitivo apunta a su impresión de la misma empresa', async () => {
    await periodo(a, 2026, 1);
    const [impresion] = await insertarImpresion(a, { libro: "'inventarios'", folio_desde: 200, folio_hasta: 201 });
    const [deB] = await insertarImpresion(b, { libro: "'inventarios'", folio_desde: 200, folio_hasta: 201 });
    await ejecutar(
      a.contexto,
      `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now() where ejercicio = 2026 and mes = 1`,
    );
    const cerrar = (impresionId: string) =>
      ejecutar(
        a.contexto,
        `update contabilidad.periodos set estado = 'definitivo', cerrado_en = now(), definitivo_por = 'impresion',
           impresion_id = '${impresionId}' where ejercicio = 2026 and mes = 1`,
      );

    expect(await restriccionDe(cerrar(deB!.id as string))).toBe('periodos_impresion_fk');
    expect(await restriccionDe(cerrar(impresion!.id as string))).toBeUndefined();
  });
});

describe('folios: reglas de la tabla', () => {
  const folios = (empresa: EmpresaDePrueba, datos: { libro: string; columnas: string; valores: string }) =>
    ejecutar(
      empresa.contexto,
      `insert into contabilidad.folios (empresa_id, libro, ${datos.columnas}) values ('${empresa.contexto.empresaId}', '${datos.libro}', ${datos.valores})`,
    );

  const completa = 'resolucion_de_habilitacion, folio_habilitado_desde, folio_habilitado_hasta';
  const estados = (columnas: string, valores: string) =>
    restriccionDe(folios(a, { libro: 'estados_financieros', columnas, valores }));

  it('la habilitación va completa o no va, con el rango en orden y el último folio dentro de él', async () => {
    expect(await estados('resolucion_de_habilitacion', "'SAT-1'")).toBe('folios_habilitacion_completa');
    expect(await estados(completa, "'SAT-1', 9, 3")).toBe('folios_rango_valido');
    expect(await estados(`ultimo_folio, ${completa}`, "50, 'SAT-1', 1, 10")).toBe('folios_ultimo_dentro_del_rango');
    expect(await estados(`ultimo_folio, ${completa}`, "5, 'SAT-1', 1, 10")).toBeUndefined();
  });

  it('el libro tiene que ser uno de los cuatro', async () => {
    const cuaderno = folios(a, { libro: 'cuaderno', columnas: 'ultimo_folio', valores: '0' });

    expect(await restriccionDe(cuaderno)).toBe('folios_libro_valido');
  });
});

describe('auditoría permanente', () => {
  it('las impresiones y los folios no se depuran', async () => {
    const filas = await comoPropietario<{ recurso: string }>(
      `select recurso from core.recursos_de_auditoria_permanente where recurso in ('contabilidad.impresiones', 'contabilidad.folios')`,
    );

    expect(filas.map((fila) => fila.recurso).sort()).toEqual(['contabilidad.folios', 'contabilidad.impresiones']);
  });
});
