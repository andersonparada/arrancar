import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { LiberacionesDeSaldo } from '../../puertos/puertos-de-devoluciones.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type { RepositorioDeAjustes } from '../../puertos/puertos-de-ajustes.js';
import type { ConsultasDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { CabidaDeMovimientos } from '../../puertos/puertos-de-castigos.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { RepositorioDeCruces, SaldosDeCobros } from '../../puertos/puertos-de-saldo-a-favor.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';

/** El recurso con que se audita quitar una aplicación, y el de los cruces. */
export const RECURSO_DE_APLICACIONES_DE_COBROS = 'cuentas-por-cobrar.aplicaciones';
export const RECURSO_DE_CRUCES = 'cuentas-por-cobrar.cruces';

/** Lo que necesitan aplicar, quitar y cruzar el saldo a favor de un recibo. */
export interface DependenciasDeSaldoAFavor {
  guardia: GuardiaDeFunciones;
  saldos: SaldosDeCobros;
  liberaciones: LiberacionesDeSaldo;
  lecturas: ConsultasDeCobros;
  cruces: RepositorioDeCruces;
  ajustes: RepositorioDeAjustes;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  movimientos: MovimientosDeDocumentos;
  libro: LibroDeVentasProcesado;
  correlativos: Correlativos;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  cargaInicial: CargaInicial;
  cabida: CabidaDeMovimientos;
}
