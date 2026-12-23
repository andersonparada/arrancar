import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { DocumentoIngresadoSinAuxiliarRegistrado } from '../../core/contratos/cuentas-por-cobrar.contratos.js';

/** Se publica dentro de la transacción del ingreso: sin él, Contabilidad no sabría que hay que reclasificar Clientes. */
export class DocumentoIngresadoSinAuxiliar extends EventoDominio<DocumentoIngresadoSinAuxiliarRegistrado> {
  readonly nombre = 'cuentas-por-cobrar.documento_ingresado_sin_auxiliar';

  constructor(datos: DocumentoIngresadoSinAuxiliarRegistrado) {
    super(datos);
  }
}
