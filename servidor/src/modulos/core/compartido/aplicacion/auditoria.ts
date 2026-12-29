/**
 * `devolver`: regresa un documento elaborado a en proceso (por ahora, solo conciliaciones).
 * `blanquear`: un cheque emitido por error vuelve a disponible y su movimiento se elimina (Bancos).
 * `corregir`: se cambió dinero o fechas de un registro; `anterior` guarda cómo estaba (Bancos: notas y saldo inicial; Empresas: la fecha de inicio).
 * `reabrir`: se reabrió algo que estaba cerrado, con su motivo (Empresas: la carga inicial).
 * `cerrar`: se cerró algo con su revisión como constancia (Empresas: la carga inicial; `anterior` lleva lo revisado).
 * `descartar`: se apartó una fila de una bandeja de trabajo sin registrarla, con su motivo (Libro de compras: DTE recibidos).
 * `autorizar`: se autorizó algo que la misma persona ingresó o completó, excepción a la separación de funciones (Cuentas por pagar).
 * `adjuntar`: se adjuntó un documento de respaldo; `anterior` lleva el documento como quedó (Empresas: balance de apertura).
 * `ajustar`: se dio de baja o se trasladó un saldo a favor, con su causa (Cuentas por pagar: ajustes de notas de crédito).
 * `reimprimir`: se volvió a imprimir un cheque o su comprobante, con su motivo; `anterior` lleva el cheque y sus impresiones (Bancos).
 * `inutilizar`: el pago de un cheque pasó a otro formulario porque el papel quedó inservible; `anterior` lleva el cheque como estaba (Bancos).
 * `cambiar_vencimiento`: se movió el vencimiento de un cargo, con el antes y el después (Cuentas por pagar).
 * `cambiar_metodo`: la SAT autorizó otro método de costeo; `anterior` lleva la fila del método anterior (Inventarios).
 * `autorizar_fallida`: alguien intentó autorizar con una credencial que no sirvió; nunca guarda la contraseña (Ventas y cobros).
 * `cambiar_contrasena`: se puso o cambió una contraseña; `anterior` lleva el usuario, nunca el hash (Identidad). Quien la pone consta como autor.
 * `adoptar`: un formato o una chequera pasó a otra versión de la base de cheques de soporte; `anterior` lleva la versión y la prueba que tenía (Bancos).
 * `configurar`: se cambió una configuración de la empresa; `anterior` lleva los valores de antes y de después (Cuentas por pagar: avisos de pago).
 * `confirmar`: el usuario confirmó expresamente, con su motivo, un registro que va contra la regla general (Libro de ventas: factura especial de una persona jurídica).
 * `pagar`: se pagó dinero de un registro (Planilla: pagos, retiros de efectivo y su liquidación); `anterior` lleva lo registrado.
 * `entregar`: quien lleva el efectivo marcó que lo entregó, con la constancia de la persona (Planilla).
 * `dividir`: un ciclo se dividió en dos y parte de su costo pasó al nuevo; `anterior` lleva el ciclo de origen como estaba (Cultivos).
 * `imprimir`: se imprimió un documento que prueba algo y puede reimprimirse; `anterior` lleva qué se imprimió, sin cifras ni textos (Planilla: constancia de liquidación y certificado de trabajo).
 * `exportar`: se sacó de la app un archivo con datos personales; `anterior` lleva qué se exportó (reporte y período), nunca los datos (Planilla: libro de salarios y resumen del IGSS).
 * `crear`: se creó un registro que por su riesgo deja rastro aunque no se borre (Ventas y cobros: cobro directo, sin caja ni banco); `anterior` lleva el registro como quedó.
 * `intento_de_eliminar`: se rechazó eliminar la ficha de una persona con protección registrada; `anterior` lleva solo la persona, sin datos médicos (Planilla: embarazo y lactancia).
 * `intento_de_terminar`: se rechazó terminar la relación de una persona con protección registrada; `anterior` lleva la causa y la fecha de fin, sin datos médicos (Planilla: embarazo y lactancia).
 * `publicar`: una receta empezó a regir desde una fecha; `anterior` lleva la receta como estaba (Producción).
 * `limite_superado`: un usuario pasó el límite de una consulta protegida; `anterior` lleva cuál, el límite y la ventana, nunca lo buscado (Ventas y cobros).
 */
export type AccionAuditada =
  | 'eliminar'
  | 'inactivar'
  | 'reactivar'
  | 'anular'
  | 'devolver'
  | 'blanquear'
  | 'corregir'
  | 'reabrir'
  | 'cerrar'
  | 'descartar'
  | 'autorizar'
  | 'asignar'
  | 'quitar'
  | 'adjuntar'
  | 'ajustar'
  | 'cambiar_vencimiento'
  | 'reimprimir'
  | 'inutilizar'
  | 'cambiar_metodo'
  | 'adoptar'
  | 'autorizar_fallida'
  | 'cambiar_contrasena'
  | 'configurar'
  | 'confirmar'
  | 'pagar'
  | 'entregar'
  | 'dividir'
  | 'imprimir'
  | 'exportar'
  | 'crear'
  | 'publicar'
  | 'ver'
  | 'limite_superado'
  | 'intento_de_terminar'
  | 'intento_de_eliminar';

/** Una baja (o su reversa): qué registro, qué se hizo, por qué y cómo estaba antes. */
export interface EntradaDeAuditoria {
  /** `<modulo>.<recurso>`, como los permisos: `terceros.contactos`. */
  recurso: string;
  registroId: string;
  accion: AccionAuditada;
  /** El registro antes del cambio, tal como lo ve la pantalla. */
  anterior: unknown;
  motivo?: string | null;
}

/**
 * Bitácora de auditoría: cada borrado, inactivación, reactivación, anulación o
 * corrección de dinero o fechas de la app. Se llama dentro de la unidad de trabajo del cambio, así que se guardan
 * los dos o ninguno; quién, en qué empresa y cuándo los pone la transacción.
 */
export interface Auditoria {
  registrar(entrada: EntradaDeAuditoria): Promise<void>;
}

/** Un cambio del estado activo, para auditar si de verdad cambió. */
export interface CambioDeEstado extends Omit<EntradaDeAuditoria, 'accion'> {
  activoAntes: boolean;
  activoDespues: boolean;
}

/** Registra la inactivación o la reactivación; si el estado no cambió, no hay nada que auditar. */
export async function auditarCambioDeEstado(
  auditoria: Auditoria,
  { activoAntes, activoDespues, ...entrada }: CambioDeEstado,
): Promise<void> {
  if (activoAntes === activoDespues) return;
  await auditoria.registrar({ ...entrada, accion: activoDespues ? 'reactivar' : 'inactivar' });
}
