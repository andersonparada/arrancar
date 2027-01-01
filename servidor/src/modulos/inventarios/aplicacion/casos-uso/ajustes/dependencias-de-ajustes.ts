import { RECURSO_DE_SOPORTES_DE_AJUSTE } from '../../../../core/contratos/inventarios-ordenes.contratos.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import type {
  ConsultasDeAjustes,
  ConsultasDeCorrecciones,
  DatosFiscalesParaIva,
  LectorDePoliticaDeAjustes,
} from '../../puertos/entorno-de-ajustes.js';
import type { CalculadorDeMerma } from '../mermas/calculador-de-merma.js';
import type { RepositorioDeAjustes } from '../../puertos/repositorio-de-ajustes.js';
import type { RepositorioDeSoporteYFactura } from '../../puertos/soporte-y-factura.js';

/** El recurso de la auditoría de los ajustes y el `recurso_dueno` de los archivos de sus soportes. */
export const RECURSO_DE_AJUSTES = RECURSO_DE_SOPORTES_DE_AJUSTE;

/** La clave del correlativo del número del ajuste (distinto del de su documento del kardex). */
export const CORRELATIVO_DE_AJUSTES = 'inventarios.ajustes';

/** Lo que usan los casos de uso de los ajustes: el kardex y lo propio de los ajustes. */
export interface DependenciasDeAjustes extends DependenciasDelKardex {
  ajustes: RepositorioDeAjustes;
  consultasDeAjustes: ConsultasDeAjustes;
  correcciones: ConsultasDeCorrecciones;
  fiscal: DatosFiscalesParaIva;
  politica: LectorDePoliticaDeAjustes;
  soportes: DocumentosProtegidos;
  soporteYFactura: RepositorioDeSoporteYFactura;
  mermas: CalculadorDeMerma;
}
