import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { RepositorioDeAjustes } from '../../puertos/puertos-de-ajustes.js';
import type { RepositorioDeAnulacionDeCobros, RetencionesAplicadas } from '../../puertos/puertos-de-anulacion.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type { ConsultasDeCobros, RetencionesDelLibro } from '../../puertos/puertos-de-cobros.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { SaldosDeCobros } from '../../puertos/puertos-de-saldo-a-favor.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que necesita quitar una retención aplicada. */
export interface DependenciasDeQuitarRetencion {
  guardia: GuardiaDeFunciones;
  saldos: Pick<SaldosDeCobros, 'bloquear'>;
  anulaciones: Pick<RepositorioDeAnulacionDeCobros, 'retencionesVigentes'>;
  aplicadas: RetencionesAplicadas;
  retenciones: Pick<RetencionesDelLibro, 'marcarDescontada'>;
  lecturas: ConsultasDeCobros;
  documentos: RepositorioDeDocumentos;
  movimientos: MovimientosDeDocumentos;
  libro: LibroDeVentasProcesado;
  ajustes: RepositorioDeAjustes;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  cargaInicial: CargaInicial;
}
