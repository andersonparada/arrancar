/** Vuelve a correr el relleno de una migración sobre datos ya guardados, en una transacción que se descarta. */
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { configuracion } from '../../configuracion.js';

export interface Relleno {
  /** El nombre del archivo en `cuentas-por-cobrar/migraciones`. */
  migracion: string;
  tabla: string;
  /** La restricción y el disparador que impiden volver a dejar la columna como antes de la migración. */
  restriccion: string;
  disparador: string;
  columna: string;
  consulta: string;
}

const sentenciaDeRelleno = ({ migracion, tabla }: Relleno) => {
  const archivo = new URL(`../../modulos/cuentas-por-cobrar/migraciones/${migracion}`, import.meta.url);
  return readFileSync(archivo, 'utf8')
    .split('--> statement-breakpoint')
    .find((sentencia) => sentencia.includes(`UPDATE "cuentas_por_cobrar"."${tabla}"`))!;
};

export async function rellenarDeNuevo<Fila extends pg.QueryResultRow>(relleno: Relleno): Promise<Fila[]> {
  const { tabla, restriccion, disparador, columna, consulta } = relleno;
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query(`alter table cuentas_por_cobrar.${tabla} drop constraint ${restriccion}`);
    await conexion.query(`alter table cuentas_por_cobrar.${tabla} disable trigger ${disparador}`);
    await conexion.query(`update cuentas_por_cobrar.${tabla} set ${columna} = null`);
    await conexion.query(sentenciaDeRelleno(relleno));
    return (await conexion.query<Fila>(consulta)).rows;
  } finally {
    await conexion.query('rollback');
    await conexion.end();
  }
}
