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
];

/** Datos personales y bancarios que no deben quedar en los registros (S13 de Planilla). */
const CAMPOS_PERSONALES = ['numero_de_cuenta', 'numeroDeCuenta', 'dpi', 'numeroDeDocumento', 'numero_de_documento'];

/** Dinero de los cuerpos de solicitud registrados: salarios y montos en centavos o en texto. */
const CAMPOS_DE_DINERO = ['salario', 'salarioBase', 'salario_base', 'sueldo', 'monto', 'montoEnCentavos', 'centavos'];

/** El campo en la raíz y hasta dos niveles adentro (un asterisco de pino cubre un solo nivel). */
const enTresNiveles = (campos: readonly string[]) => campos.flatMap((campo) => [campo, `*.${campo}`, `*.*.${campo}`]);

export const CAMPOS_SECRETOS_DEL_REGISTRO = [
  ...CAMPOS_SECRETOS_FIJOS,
  ...enTresNiveles([...CAMPOS_PERSONALES, ...CAMPOS_DE_DINERO]),
];

/** Opción `redact` de pino: los campos secretos se muestran como `[Redacted]`. */
export const REDACCION_DEL_REGISTRO = { paths: CAMPOS_SECRETOS_DEL_REGISTRO, censor: '[Redacted]' };
