import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type { RepositorioDeAnulacionDeCobros } from '../../puertos/puertos-de-anulacion.js';
import type { RepositorioDeAjustes } from '../../puertos/puertos-de-ajustes.js';
import type {
  AutorizacionesDeOperacion,
  ConsultasDeCobros,
  RetencionesDelLibro,
} from '../../puertos/puertos-de-cobros.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { AnulacionesEnBancos, RepositorioDeDevoluciones } from '../../puertos/puertos-de-devoluciones.js';
import type { RepositorioDeCruces, SaldosDeCobros } from '../../puertos/puertos-de-saldo-a-favor.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export interface DependenciasDeAnularCobro {
  guardia: GuardiaDeFunciones;
  saldos: Pick<SaldosDeCobros, 'bloquear'>;
  anulaciones: RepositorioDeAnulacionDeCobros;
  devoluciones: Pick<RepositorioDeDevoluciones, 'tieneVigentesDelCobro'>;
  ajustes: RepositorioDeAjustes;
  cruces: RepositorioDeCruces;
  lecturas: ConsultasDeCobros;
  documentos: RepositorioDeDocumentos;
  movimientos: MovimientosDeDocumentos;
  libro: LibroDeVentasProcesado;
  retenciones: Pick<RetencionesDelLibro, 'marcarDescontada'>;
  banco: AnulacionesEnBancos;
  autorizaciones: AutorizacionesDeOperacion;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
}
