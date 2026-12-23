/**
 * Apoyo de las pruebas de integración de las partidas: dos empresas de una cuenta con sus cuentas contables, y SQL
 * directo contra las tablas (como la aplicación, con RLS) para probar los disparadores y los `check` sin pasar por el
 * dominio.
 */
import { sql } from 'drizzle-orm';
import pg, { DatabaseError } from 'pg';
import { configuracion } from '../../../../configuracion.js';
import { bd } from '../../../core/base-datos/conexion.js';
import { migrarModulos } from '../../../core/base-datos/migrador.js';
import { bdPropietario } from '../../../core/base-datos/sembrado-de-prueba.soporte.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { cuentas as cuentasDeSuscriptor } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { definicionesModulos } from '../../../indice.js';
import { cuentas } from './cuentas.tablas.js';
import { vaciarTablas } from '../../../core/base-datos/vaciar-tablas.soporte.js';

export interface EmpresaDePrueba {
  contexto: ContextoEmpresa;
  /** Dos cuentas de detalle activas, una de mayor y una de detalle inactiva. */
  caja: string;
  banco: string;
  mayor: string;
  inactiva: string;
}

/** El error de PostgreSQL de la causa: Drizzle envuelve el original en sus propias excepciones. */
export async function errorDePostgres(operacion: Promise<unknown>): Promise<DatabaseError | undefined> {
  try {
    await operacion;
  } catch (error) {
    for (let actual = error; actual; actual = (actual as { cause?: unknown }).cause) {
      if (actual instanceof DatabaseError) return actual;
    }
  }
  return undefined;
}

/** Corre SQL como el dueño de la base (sin RLS): para preparar y para borrar empresas. */
export async function comoPropietario<T extends pg.QueryResultRow>(texto: string): Promise<T[]> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    return (await conexion.query<T>(texto)).rows;
  } finally {
    await conexion.end();
  }
}

/** Una sentencia como la aplicación, en la empresa del contexto. */
export async function ejecutar(contexto: ContextoEmpresa, texto: string): Promise<Record<string, unknown>[]> {
  const resultado = await enTransaccionSegura(contexto, (tx) => tx.execute(sql.raw(texto)));
  return resultado.rows as Record<string, unknown>[];
}

async function crearCuenta(
  contexto: ContextoEmpresa,
  { codigo, esDeDetalle, activo }: { codigo: string; esDeDetalle: boolean; activo: boolean },
): Promise<string> {
  const [fila] = await enTransaccionSegura(contexto, (tx) =>
    tx
      .insert(cuentas)
      .values({
        empresaId: contexto.empresaId,
        codigo,
        nombre: `Cuenta ${codigo}`,
        nivel: 1,
        naturaleza: 'deudora',
        tipo: 'balance',
        esDeDetalle,
        rubro: 'efectivo',
        claseDeFlujo: 'efectivo',
        activo,
      })
      .returning(),
  );
  return fila!.id;
}

async function armarEmpresa(contexto: ContextoEmpresa): Promise<EmpresaDePrueba> {
  const hacer = (codigo: string, esDeDetalle = true, activo = true) =>
    crearCuenta(contexto, { codigo, esDeDetalle, activo });
  return {
    contexto,
    caja: await hacer('1'),
    banco: await hacer('2'),
    mayor: await hacer('3', false),
    inactiva: await hacer('4', true, false),
  };
}

/** Migra, limpia y crea dos empresas de una misma cuenta, cada una con sus cuentas contables. */
export async function armarBase(nombreDeUsuario: string): Promise<{ a: EmpresaDePrueba; b: EmpresaDePrueba }> {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  await vaciarTablas(bdPropietario.$client, ['core.cuentas', 'core.usuarios']);
  const [suscriptor] = await bd.insert(cuentasDeSuscriptor).values({ nombre: 'Cuenta de partidas' }).returning();
  const [usuario] = await bd
    .insert(usuarios)
    .values({ usuario: nombreDeUsuario, nombres: 'Partidas', hashContrasena: 'x' })
    .returning();
  const filas = await bdPropietario
    .insert(empresas)
    .values([
      { cuentaId: suscriptor!.id, nombre: 'Empresa A' },
      { cuentaId: suscriptor!.id, nombre: 'Empresa B' },
    ])
    .returning();
  const contexto = (empresaId: string): ContextoEmpresa => ({
    empresaId,
    cuentaId: suscriptor!.id,
    usuarioId: usuario!.id,
  });
  return {
    a: await armarEmpresa(contexto(filas[0]!.id)),
    b: await armarEmpresa(contexto(filas[1]!.id)),
  };
}

/** Crea el período del mes (abierto) si no existe. */
export const periodo = (empresa: EmpresaDePrueba, ejercicio = 2026, mes = 9) =>
  ejecutar(
    empresa.contexto,
    `insert into contabilidad.periodos (empresa_id, ejercicio, mes, desde, hasta)
     values ('${empresa.contexto.empresaId}', ${ejercicio}, ${mes},
       make_date(${ejercicio}, ${mes}, 1), (make_date(${ejercicio}, ${mes}, 1) + interval '1 month - 1 day')::date)
     on conflict do nothing`,
  );

export type LineaSql = [cuentaId: string, debe: number, haber: number];

/** Inserta una partida en borrador (con su período) y sus líneas; devuelve su id. */
export async function partidaEnBorrador(
  empresa: EmpresaDePrueba,
  lineas: LineaSql[],
  { fecha = '2026-09-15', total }: { fecha?: string; total?: number } = {},
): Promise<string> {
  const [anio, mes] = fecha.split('-').map(Number) as [number, number];
  await periodo(empresa, anio, mes);
  const id = crypto.randomUUID();
  const debe = lineas.reduce((suma, [, d]) => suma + d, 0);
  const empresaId = empresa.contexto.empresaId;
  await ejecutar(
    empresa.contexto,
    `insert into contabilidad.partidas (id, empresa_id, tipo, estado, fecha, ejercicio, mes, glosa, total)
     values ('${id}', '${empresaId}', 'diario', 'borrador', '${fecha}', ${anio}, ${mes}, 'Prueba', ${total ?? debe})`,
  );
  for (const [indice, [cuentaId, d, h]] of lineas.entries()) {
    await ejecutar(
      empresa.contexto,
      `insert into contabilidad.lineas_de_partida (empresa_id, partida_id, numero, cuenta_id, debe, haber)
       values ('${empresaId}', '${id}', ${indice + 1}, '${cuentaId}', ${d}, ${h})`,
    );
  }
  return id;
}

let siguienteNumero = 0;

/** Pasa el borrador a contabilizada con el siguiente número de la prueba. */
export function contabilizar(empresa: EmpresaDePrueba, id: string): Promise<unknown> {
  siguienteNumero += 1;
  return ejecutar(
    empresa.contexto,
    `update contabilidad.partidas set estado = 'contabilizada', numero = ${siguienteNumero}, anio_de_numero = 2026
     where id = '${id}'`,
  );
}

/** Un borrador cuadrado (Q100.00 de la caja al banco) ya contabilizado. */
export async function partidaContabilizada(empresa: EmpresaDePrueba): Promise<string> {
  const id = await partidaEnBorrador(empresa, [
    [empresa.caja, 100, 0],
    [empresa.banco, 0, 100],
  ]);
  await contabilizar(empresa, id);
  return id;
}
