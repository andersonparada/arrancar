import { sql } from 'drizzle-orm';
import { check, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'empresaId'
  | 'terceroId'
  | 'codigo'
  | 'sexo'
  | 'fechaDeNacimiento'
  | 'mayoriaDeclaradaPor'
  | 'mayoriaDeclaradaEn'
  | 'vecindadDepartamentoCodigo'
  | 'vecindadMunicipioCodigo'
  | 'hijos'
  | 'esMadre'
  | 'afiliadoIgss'
  | 'numeroDeAfiliacion'
  | 'motivoSinIgss'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'formaDePago'
  | 'banco'
  | 'tipoDeCuenta'
  | 'numeroDeCuenta'
  | 'datosIncompletos'
  | 'incompletoDesde',
  AnyPgColumn
>;

/** Únicos, el destino de las llaves y los índices de las consultas y de los avisos. */
export function indicesDeTrabajador(t: Columnas) {
  return [
    unique('trabajadores_tercero_unico').on(t.empresaId, t.terceroId),
    unique('trabajadores_codigo_unico').on(t.empresaId, t.codigo),
    uniqueIndex('trabajadores_afiliacion_unica')
      .on(t.empresaId, t.numeroDeAfiliacion)
      .where(sql`${t.numeroDeAfiliacion} is not null`),
    ...indicesDeConsulta(t),
  ];
}

/** Los índices de las consultas y de los avisos. */
function indicesDeConsulta(t: Columnas) {
  return [
    index('trabajadores_localidad_idx').on(t.localidadId),
    index('trabajadores_grupo_idx')
      .on(t.grupoDePagoId)
      .where(sql`${t.grupoDePagoId} is not null`),
    index('trabajadores_cuenta_idx')
      .on(t.empresaId, t.banco, t.numeroDeCuenta)
      .where(sql`${t.numeroDeCuenta} is not null`),
    index('trabajadores_duplicados_idx').on(
      t.empresaId,
      t.vecindadDepartamentoCodigo,
      t.vecindadMunicipioCodigo,
      t.sexo,
    ),
    index('trabajadores_mayoria_idx')
      .on(t.mayoriaDeclaradaPor)
      .where(sql`${t.mayoriaDeclaradaPor} is not null`),
    index('trabajadores_incompletos_idx')
      .on(t.empresaId)
      .where(sql`${t.datosIncompletos}`),
  ];
}

/** Las reglas de forma; el dominio y Zod las repiten para dar mensajes claros. */
export function reglasDeTrabajador(t: Columnas) {
  return [
    check('trabajadores_codigo_valido', sql`${t.codigo} ~ '^[A-Z0-9-]{1,12}$'`),
    check('trabajadores_sexo_valido', sql`${t.sexo} in ('F', 'M')`),
    check('trabajadores_madre_es_mujer', sql`not ${t.esMadre} or ${t.sexo} = 'F'`),
    check('trabajadores_hijos_validos', sql`${t.hijos} is null or ${t.hijos} between 0 and 40`),
    check('trabajadores_forma_de_pago_valida', sql`${t.formaDePago} in ('transferencia', 'cheque', 'efectivo')`),
    check(
      'trabajadores_afiliacion_valida',
      sql`(${t.afiliadoIgss} or ${t.motivoSinIgss} is not null) and (${t.numeroDeAfiliacion} is null or (${t.afiliadoIgss} and ${t.numeroDeAfiliacion} ~ '^[0-9]{1,13}$'))`,
    ),
    check(
      'trabajadores_motivo_sin_igss_valido',
      sql`${t.motivoSinIgss} is null or char_length(${t.motivoSinIgss}) between 10 and 300`,
    ),
    ...reglasDeCuentaYMayoria(t),
  ];
}

/** La cuenta bancaria completa y la declaración de mayoría de edad. */
function reglasDeCuentaYMayoria(t: Columnas) {
  return [
    check(
      'trabajadores_cuenta_completa',
      sql`(${t.banco} is null) = (${t.numeroDeCuenta} is null) and (${t.banco} is null) = (${t.tipoDeCuenta} is null)`,
    ),
    check(
      'trabajadores_tipo_de_cuenta_valido',
      sql`${t.tipoDeCuenta} is null or ${t.tipoDeCuenta} in ('monetaria', 'ahorro')`,
    ),
    check(
      'trabajadores_transferencia_con_cuenta',
      sql`${t.formaDePago} <> 'transferencia' or ${t.numeroDeCuenta} is not null`,
    ),
    check(
      'trabajadores_mayoria_en_pareja',
      sql`(${t.mayoriaDeclaradaPor} is null) = (${t.mayoriaDeclaradaEn} is null)`,
    ),
    check(
      'trabajadores_mayoria_de_edad_requerida',
      sql`${t.fechaDeNacimiento} is not null or ${t.mayoriaDeclaradaPor} is not null`,
    ),
    check('trabajadores_incompleto_en_pareja', sql`${t.datosIncompletos} = (${t.incompletoDesde} is not null)`),
  ];
}
