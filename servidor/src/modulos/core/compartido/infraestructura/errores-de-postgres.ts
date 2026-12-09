import { DatabaseError } from 'pg';
import {
  CertificacionFelInmutable,
  OperacionOcupada,
  RecursoDuplicado,
  RecursoEnUso,
  RecursoNoEncontrado,
} from '../aplicacion/errores.js';
import { ReglaDeNegocioInfringida, type ErrorEsperado } from '../dominio/errores.js';

import {
  CambioProtegido,
  MENSAJES_DE_EXCLUSION_DE_PLANILLA,
  MENSAJES_DE_LLAVE_DE_PLANILLA,
  PROTECCION_DE_PLANILLA,
} from './errores-de-protecciones.js';
import { CAMPOS_DE_UNICOS_DE_CATALOGOS, MENSAJES_DE_UNICOS_DE_CATALOGOS } from './unicos-de-catalogos.js';

const VIOLACION_DE_UNICIDAD = '23505';
const VIOLACION_DE_LLAVE_FORANEA = '23503';
const VIOLACION_DE_POLITICA_RLS = '42501';
const VIOLACION_DE_EXCLUSION = '23P01';
const ESPERA_DE_BLOQUEO_AGOTADA = '55P03';
const BLOQUEO_EN_CRUZ = '40P01';
const CERTIFICACION_FEL_INMUTABLE = 'AR002';
const PROFUNDIDAD_MAXIMA_DE_CAUSAS = 5;

const PEDIR_ACCESO_A_LOCALIDADES = 'Si no la ve, pida acceso a quien administra las localidades.';
const PEDIR_ACCESO_AL_INMUEBLE = 'Si no lo ve, pida acceso a su localidad a quien administra las localidades.';
const MENSAJE_DOCUMENTO_DE_LA_CUENTA =
  'Ese documento ya está registrado en esta empresa o en otra empresa de su cuenta.';

const MENSAJE_FACTURA_ANTERIOR_REPETIDA = 'Otra persona acaba de registrar esa factura anterior; vuelva a intentar.';

const MENSAJE_DE_DOCUMENTO_CON_MOVIMIENTOS =
  'El documento tiene movimientos en Inventarios, aunque estén anulados, y no se puede eliminar: anúlelo en su lugar.';

const MENSAJES_POR_RESTRICCION: Readonly<Record<string, string>> = {
  usuarios_usuario_unico: 'Ese nombre de usuario ya está en uso.',
  roles_nombre_por_cuenta: 'Ya existe un rol con ese nombre.',
  cuentas_bancarias_numero_por_banco_unico: 'Ya existe una cuenta con ese número en ese banco.',
  conceptos_nombre_unico: 'Ya existe un concepto con ese nombre.',
  formatos_de_cheque_nombre_unico: 'Ya existe un formato de cheque con ese nombre.',
  impresiones_de_cheques_un_original: 'Otra persona acaba de imprimir ese cheque; vuelva a abrir la ventana.',
  tipos_de_localidad_nombre_unico: 'Ya existe un tipo de localidad con ese nombre.',
  localidades_codigo_unico: `Ya existe una localidad con ese código. ${PEDIR_ACCESO_A_LOCALIDADES}`,
  localidades_nombre_unico: `Ya existe una localidad con ese nombre. ${PEDIR_ACCESO_A_LOCALIDADES}`,
  feriados_fecha_unica: 'Ya hay un asueto en esa fecha.',
  departamentos_codigo_unico: 'Ya existe un departamento con ese código.',
  departamentos_nombre_unico: 'Ya existe un departamento con ese nombre.',
  localidades_establecimiento_sat_unico: `Ya existe una localidad con ese código de establecimiento SAT. ${PEDIR_ACCESO_A_LOCALIDADES}`,
  inmuebles_nombre_unico: `Ya existe un inmueble con ese nombre. ${PEDIR_ACCESO_AL_INMUEBLE}`,
  inmuebles_registro_unico: `Ese inmueble ya está registrado (mismo registro, departamento, finca, folio y libro). ${PEDIR_ACCESO_AL_INMUEBLE}`,
  valores_de_inmueble_fecha_unico:
    'Ya hay un valor de esa fuente con esa fecha. Un valor no se edita: registre otro con otra fecha.',
  activos_codigo_unico: 'Ya existe un activo con ese código.',
  documentos_sat_unico: MENSAJE_DOCUMENTO_DE_LA_CUENTA,
  documentos_autorizacion_fel_unica: MENSAJE_DOCUMENTO_DE_LA_CUENTA,
  documentos_del_proveedor_unico: 'Ese documento ya está registrado.',
  documentos_documento_unico: 'Ese documento ya está en Cuentas por pagar.',
  documentos_numero_por_proveedor_unico:
    'Ese documento ya está en Cuentas por pagar (como saldo inicial o desde el libro de compras).',
  contrasena_documentos_vigente_unico: 'Ese documento ya está en otra contraseña vigente.',
  aplicaciones_de_pagos_retencion_una_vez:
    'Otro pago de este documento ya descontó su retención; vuelva a abrir la ventana.',
  facturas_anteriores_del_proveedor_unica: MENSAJE_FACTURA_ANTERIOR_REPETIDA,
  facturas_anteriores_autorizacion_fel_unica: MENSAJE_FACTURA_ANTERIOR_REPETIDA,
  datos_fiscales_de_empresa_vigencia_unica: 'Ya hay un régimen registrado desde ese mes.',
  planillas_ordinaria_por_periodo: 'Ya hay una planilla ordinaria de ese grupo para ese período.',
  planillas_numero_unico: 'Otra persona acaba de crear una planilla; vuelva a intentar.',
  novedades_origen_unico: 'Esa novedad ya llegó de su origen para esa persona y ese concepto.',
  turnos_uno_abierto: 'Otra persona acaba de abrir un turno en esa caja; vuelva a revisar.',
  ...MENSAJES_DE_UNICOS_DE_CATALOGOS,
};

/** Llaves foráneas que se rechazan con un mensaje que guía, en vez del genérico «está relacionado con otros datos». */
const MENSAJES_DE_LLAVE: Readonly<Record<string, string>> = {
  costos_linea_fk:
    'El documento tiene costos capitalizados en Activos fijos, aunque estén anulados, y no se puede eliminar: anúlelo en su lugar.',
  movimientos_linea_de_compra_fk: MENSAJE_DE_DOCUMENTO_CON_MOVIMIENTOS,
  documentos_compra_fk: MENSAJE_DE_DOCUMENTO_CON_MOVIMIENTOS,
  conceptos_de_puesto_concepto_fk:
    'Algún puesto usa este concepto: quítelo del puesto antes de eliminarlo, o inactívelo.',
  puestos_departamento_fk:
    'Algún puesto de la planilla usa este departamento: cámbielo antes de eliminarlo, o inactívelo.',
  condiciones_puesto_fk: 'Alguna condición de la planilla usa este puesto: inactívelo en lugar de eliminarlo.',
  conceptos_de_condicion_concepto_fk:
    'Alguna condición de la planilla usa este concepto: quítelo de ella antes de eliminarlo, o inactívelo.',
  condiciones_grupo_fk: 'Alguna condición de la planilla usa este grupo de pago: inactívelo en lugar de eliminarlo.',
  trabajadores_grupo_fk: 'Algún trabajador usa este grupo de pago: inactívelo en lugar de eliminarlo.',
  condiciones_departamento_fk:
    'Alguna condición de la planilla usa este departamento: cámbielo antes de eliminarlo, o inactívelo.',
  condiciones_localidad_fk: 'Alguna condición de la planilla usa esta localidad: no se puede eliminar.',
  trabajadores_localidad_fk: 'Algún trabajador de la planilla usa esta localidad: no se puede eliminar.',
  cuentas_padre_fk: 'La cuenta tiene cuentas inferiores: elimínelas antes o déjela como está.',
  componentes_de_combo_producto_fk: 'El producto forma parte de un combo: quítelo del combo antes de eliminarlo.',
  lineas_de_venta_producto_fk: 'El producto ya tiene ventas y no se puede eliminar: inactívelo.',
  pagos_de_venta_medio_fk: 'El medio de pago ya tiene pagos y no se puede eliminar: inactívelo.',
  movimientos_de_caja_medio_fk: 'El medio de pago ya tiene movimientos de caja y no se puede eliminar: inactívelo.',
  ventas_forma_fk: 'La forma ya tiene ventas y no se puede eliminar: inactívela.',
  ventas_numeracion_fk: 'La numeración ya tiene documentos y no se puede eliminar: inactívela.',
  ...MENSAJES_DE_LLAVE_DE_PLANILLA,
};

/** Restricciones únicas cuyo valor repetido lo escribe el usuario en un campo: el cliente lo marca ahí. */
const CAMPOS_POR_RESTRICCION: Readonly<Record<string, string>> = {
  documentos_numero_por_proveedor_unico: 'numero',
  activos_codigo_unico: 'codigo',
  ...CAMPOS_DE_UNICOS_DE_CATALOGOS,
};

/** Restricciones de exclusión (rangos que no pueden traslaparse) y lo que se le dice al usuario. */
const MENSAJES_DE_EXCLUSION: Readonly<Record<string, string>> = {
  vigencias_de_combustible_sin_traslape: 'Esa vigencia se traslapa con otra del mismo combustible.',
  relaciones_laborales_sin_traslape: 'Las fechas se traslapan con otra relación laboral de la misma persona.',
  condiciones_sin_traslape: 'Las fechas se traslapan con otra condición de la misma relación.',
  usos_sin_traslape: 'Ese período se traslapa con otro uso de la parcela.',
  emisiones_del_libro_sin_traslape: 'Esos folios del libro ya fueron usados por otra emisión.',
  autorizaciones_del_libro_sin_traslape: 'Esos folios ya están cubiertos por otra autorización del libro.',
  categorias_de_animales_sin_traslape: 'Esa categoría se traslapa con otra del mismo animal.',
  ubicaciones_sin_traslape: 'Esa ubicación se traslapa con otra del mismo animal.',
  propiedades_de_animales_sin_traslape: 'Esa propiedad se traslapa con otra del mismo animal.',
  ...MENSAJES_DE_EXCLUSION_DE_PLANILLA,
};

/** La base de datos rechazó un registro cuyo rango se traslapa con el de otro. */
class RangoTraslapado extends ReglaDeNegocioInfringida {
  readonly codigo = 'traslape';
}

/** La base de datos rechazó un valor repetido en una columna única. */
class ValorUnicoRepetido extends RecursoDuplicado {
  override readonly codigo = 'duplicado';
}

/** Drizzle envuelve los errores de PostgreSQL; se buscan en la cadena de causas. */
function buscarErrorDePostgres(error: unknown): DatabaseError | null {
  let actual = error;
  for (let nivel = 0; actual && nivel < PROFUNDIDAD_MAXIMA_DE_CAUSAS; nivel++) {
    if (actual instanceof DatabaseError) return actual;
    actual = (actual as { cause?: unknown }).cause;
  }
  return null;
}

/** Si el error es de PostgreSQL por un valor repetido en esa restricción única (o llave primaria). */
export function violoLaUnicidadDe(error: unknown, restriccion: string): boolean {
  const errorDePostgres = buscarErrorDePostgres(error);
  return errorDePostgres?.code === VIOLACION_DE_UNICIDAD && errorDePostgres.constraint === restriccion;
}

/**
 * El código 42501 lo usan la RLS y los privilegios. Solo la RLS (fila fuera del alcance) es esperada; un privilegio
 * negado (`permission denied for…`) es siempre un error de programación y debe salir como fallo inesperado.
 */
function esDePoliticaRls(mensaje: string): boolean {
  return mensaje.includes('row-level security');
}

/** Cómo se traduce cada código de error de PostgreSQL, según la restricción que lo causó. */
const INTERPRETES_POR_CODIGO: Readonly<Record<string, (error: DatabaseError) => ErrorEsperado | null>> = {
  [VIOLACION_DE_UNICIDAD]: ({ constraint: restriccion = '' }) =>
    new ValorUnicoRepetido(
      MENSAJES_POR_RESTRICCION[restriccion] ?? 'El registro ya existe.',
      restriccion in CAMPOS_POR_RESTRICCION ? { campo: CAMPOS_POR_RESTRICCION[restriccion] } : undefined,
    ),
  [VIOLACION_DE_LLAVE_FORANEA]: ({ constraint: restriccion = '' }) => new RecursoEnUso(MENSAJES_DE_LLAVE[restriccion]),
  [VIOLACION_DE_EXCLUSION]: ({ constraint: restriccion = '' }) =>
    new RangoTraslapado(MENSAJES_DE_EXCLUSION[restriccion] ?? 'El registro se traslapa con otro.'),
  [ESPERA_DE_BLOQUEO_AGOTADA]: () => new OperacionOcupada(),
  [BLOQUEO_EN_CRUZ]: () => new OperacionOcupada(),
  [CERTIFICACION_FEL_INMUTABLE]: () => new CertificacionFelInmutable(),
  [PROTECCION_DE_PLANILLA]: ({ message }) => new CambioProtegido(message),
  [VIOLACION_DE_POLITICA_RLS]: ({ message }) =>
    esDePoliticaRls(message) ? new RecursoNoEncontrado('El registro') : null,
};

/**
 * Convierte en error esperado lo que la base de datos rechaza por sus
 * restricciones (valores únicos, llaves foráneas y rangos traslapados), por esperas de bloqueo agotadas o bloqueos en cruz (sin detalle de SQL) o por las políticas RLS
 * (fila fuera del alcance: se responde como no encontrada, sin revelar nada; un privilegio negado no); cualquier otro error sigue
 * siendo un fallo inesperado.
 */
export function interpretarErrorDePostgres(error: unknown): ErrorEsperado | null {
  const errorDePostgres = buscarErrorDePostgres(error);
  if (!errorDePostgres) return null;
  return INTERPRETES_POR_CODIGO[errorDePostgres.code ?? '']?.(errorDePostgres) ?? null;
}
