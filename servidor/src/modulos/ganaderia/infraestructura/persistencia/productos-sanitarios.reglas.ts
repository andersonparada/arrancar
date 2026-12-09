import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import {
  MAXIMO_DE_DIAS_DE_RETIRO,
  TIPOS_DE_PRODUCTO_SANITARIO,
  UNIDADES_DE_DOSIS,
} from '../../dominio/producto-sanitario.js';

type Columnas = Record<
  | 'nombre'
  | 'tipo'
  | 'principioActivo'
  | 'diasDeRetiroDeLeche'
  | 'diasDeRetiroDeCarne'
  | 'dosisSugerida'
  | 'unidadDeDosis',
  AnyPgColumn
>;

const retiroValido = (dias: AnyPgColumn) => sql`${dias} between 0 and ${sql.raw(String(MAXIMO_DE_DIAS_DE_RETIRO))}`;

/** Los textos van recortados y con su largo; los días de retiro, de 0 a 365; la dosis es positiva y va con su unidad. */
export const reglasDeProductoSanitario = (t: Columnas) => [
  check('productos_sanitarios_nombre_largo', textoRecortado(t.nombre, 120)),
  check('productos_sanitarios_principio_activo_largo', textoRecortado(t.principioActivo, 120)),
  check('productos_sanitarios_tipo_valido', sql`${t.tipo} in (${enSql(TIPOS_DE_PRODUCTO_SANITARIO)})`),
  check('productos_sanitarios_retiro_de_leche', retiroValido(t.diasDeRetiroDeLeche)),
  check('productos_sanitarios_retiro_de_carne', retiroValido(t.diasDeRetiroDeCarne)),
  check('productos_sanitarios_dosis_positiva', sql`${t.dosisSugerida} is null or ${t.dosisSugerida} > 0`),
  check(
    'productos_sanitarios_unidad_valida',
    sql`${t.unidadDeDosis} is null or ${t.unidadDeDosis} in (${enSql(UNIDADES_DE_DOSIS)})`,
  ),
  check('productos_sanitarios_dosis_con_unidad', sql`(${t.dosisSugerida} is null) = (${t.unidadDeDosis} is null)`),
];
