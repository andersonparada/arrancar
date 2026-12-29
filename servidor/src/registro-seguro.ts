import { DrizzleQueryError } from 'drizzle-orm';
import pino from 'pino';

/**
 * Campos que nunca deben aparecer en los registros (C2 de la revisión de seguridad): contraseñas del
 * servidor de correo y de cualquier otro lado, y las credenciales de `auth` de nodemailer. Los comodines
 * de pino cubren un nivel por asterisco, por eso se listan la raíz y hasta dos niveles.
 */
const CAMPOS_SECRETOS_FIJOS = [
  'contrasena',
  '*.contrasena',
  '*.*.contrasena',
  'pass',
  '*.pass',
  '*.*.pass',
  'password',
  '*.password',
  '*.*.password',
  'contrasenaNueva',
  '*.contrasenaNueva',
  '*.*.contrasenaNueva',
  'contrasena_cifrada',
  '*.contrasena_cifrada',
  '*.*.contrasena_cifrada',
  'clave',
  '*.clave',
  '*.*.clave',
  'token',
  '*.token',
  '*.*.token',
  'CLAVE_SECRETOS',
  '*.CLAVE_SECRETOS',
  '*.*.CLAVE_SECRETOS',
  'auth',
  '*.auth',
  '*.*.auth',
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  // Llamadas salientes y secretos cifrados (FEL-A1): las credenciales de un certificador y sus cabeceras.
  ...['llave', 'cifrado', 'valor', 'credenciales', 'cabeceras'].flatMap((campo) => [
    campo,
    `*.${campo}`,
    `*.*.${campo}`,
  ]),
  '*.headers.authorization',
  '*.headers.cookie',
];

/** Datos personales y bancarios que no deben quedar en los registros (S13 de Planilla). */
const CAMPOS_PERSONALES = [
  'numero_de_cuenta',
  'numeroDeCuenta',
  'dpi',
  'numeroDeDocumento',
  'numero_de_documento',
  // Ubicación de los terrenos (PA-6).
  'geometria',
  'esquinas',
  'latitud',
  'longitud',
  // Lo leído de un archivo o de una tabla de coordenadas, con los nombres que traiga (PA-6i y PA-6j).
  'filas',
  'figuras',
  'coordenadas',
  // Embarazo y lactancia (PL-EL): dato de salud; ni las fechas ni la autorización judicial se registran.
  ...[
    'fechaDeAviso',
    'fechaDeCertificacion',
    'fechaProbableDeParto',
    'fechaRealDeParto',
    'fechaFinDeLactancia',
    'fechaFinDeProteccion',
    'fechaDeAutorizacion',
    'juzgado',
    'expediente',
    // Embargos (PL-EMB): quién recibió el oficio.
    'recibidaPor',
    'oficioNumero',
    'receptor',
    'receptorOrdenado',
    'cuentaDeEntrega',
  ].flatMap((campo) => [campo, campo.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`)]),
];

/** Dinero de los cuerpos de solicitud registrados: salarios y montos en centavos o en texto. */
const CAMPOS_DE_DINERO = [
  'salario',
  'salarioBase',
  'salario_base',
  'sueldo',
  'monto',
  'montoEnCentavos',
  'centavos',
  'precio',
  'montoAlcanzado',
  'montoDeAtrasos',
  // Dinero guardado (CXC-DG-C): lo que sale, lo contado y la boleta.
  ...['efectivo', 'efectivoContado', 'efectivoEsperado', 'cuenta', 'boleta'].flatMap((campo) => [
    campo,
    campo.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`),
  ]),
  // Embargos (PL-EMB): lo que está en disputa y con qué se midió.
  ...['montoEnDisputa', 'enDisputaMedido', 'medicionDeEmbargos'].flatMap((campo) => [
    campo,
    campo.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`),
  ]),
];

/** El campo en la raíz y hasta dos niveles adentro (un asterisco de pino cubre un solo nivel). */
const enTresNiveles = (campos: readonly string[]) => campos.flatMap((campo) => [campo, `*.${campo}`, `*.*.${campo}`]);

export const CAMPOS_SECRETOS_DEL_REGISTRO = [
  ...CAMPOS_SECRETOS_FIJOS,
  ...enTresNiveles([...CAMPOS_PERSONALES, ...CAMPOS_DE_DINERO]),
];

/** Opción `redact` de pino: los campos secretos se muestran como `[Redacted]`. */
export const REDACCION_DEL_REGISTRO = { paths: CAMPOS_SECRETOS_DEL_REGISTRO, censor: '[Redacted]' };

/** Campos del error de PostgreSQL que traen la fila entera o la consulta con sus valores. */
const CAMPOS_DEL_ERROR_CON_DATOS = ['params', 'detail', 'where', 'internalQuery', 'parameters'];

/** Lo que el error dice de sí mismo sin los valores: de una consulta de Drizzle, solo el texto con sus marcadores `$1`. */
const mensajeSeguroDe = (error: Error): string =>
  error instanceof DrizzleQueryError ? `Failed query: ${error.query}` : error.message;

/** La pila del error con su mensaje cambiado por el seguro (se busca el mensaje exacto, sin interpretar su contenido). */
function pilaSegura(error: Error): string {
  const pila = error.stack ?? '';
  const inicio = pila.indexOf(error.message);
  if (!(error instanceof DrizzleQueryError) || inicio < 0) return pila;
  return pila.slice(0, inicio) + mensajeSeguroDe(error) + pila.slice(inicio + error.message.length);
}

/** Como `messageWithCauses` y `stackWithCauses` de pino, pero con lo seguro de cada eslabón de la cadena. */
function conCausas(error: Error, de: (eslabon: Error) => string, unir: string): string {
  const causa = error.cause instanceof Error ? conCausas(error.cause, de, unir) : null;
  return causa === null ? de(error) : `${de(error)}${unir}${causa}`;
}

/**
 * Deja un error listo para el registro sin los valores de la consulta (H1 de la revisión de `seguridad` de PL-EL, CWE-532):
 * conserva el texto de la consulta con sus marcadores `$1`, pero no `params`, ni el `detail`, `where` ni `internalQuery` de
 * PostgreSQL, que repiten la fila. Se aplica también a la causa.
 */
export function serializarErrorSeguro(error: unknown): unknown {
  if (!(error instanceof Error)) return error;
  const serializado: Record<string, unknown> = { ...pino.stdSerializers.err(error) };
  for (const campo of CAMPOS_DEL_ERROR_CON_DATOS) delete serializado[campo];
  serializado.message = conCausas(error, mensajeSeguroDe, ': ');
  serializado.stack = conCausas(error, pilaSegura, '\ncaused by: ');
  if (error.cause !== undefined) serializado.cause = serializarErrorSeguro(error.cause);
  return serializado;
}
