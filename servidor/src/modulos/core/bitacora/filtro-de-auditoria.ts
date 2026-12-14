import { FiltroDeAuditoriaSensible } from './aplicacion/filtro-de-auditoria-sensible.js';
import { RecursosSensiblesEnRegistro } from './infraestructura/recursos-sensibles-en-registro.js';

/** El filtro con los recursos sensibles que declaran los módulos; lo usa todo lector de `core.auditoria`. */
export const filtroDeAuditoria = new FiltroDeAuditoriaSensible(new RecursosSensiblesEnRegistro());
