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
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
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
  /** De qué cuenta es la nota de un cobro: va en su evento de anulación. */
  cuentasDeBancos: CuentasDeBancos;
  autorizaciones: AutorizacionesDeOperacion;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  cargaInicial: CargaInicial;
}

export interface CuentasDeBancos {
  cuentaDe(movimientoId: string): Promise<string | null>;
}

/** Lo que hace falta para deshacer un cobro ya revisado; lo usan la anulación de un cobro, de un recibo y de una venta. */
export type DependenciasDeDeshacerCobro = Pick<
  DependenciasDeAnularCobro,
  | 'anulaciones'
  | 'ajustes'
  | 'cruces'
  | 'lecturas'
  | 'documentos'
  | 'movimientos'
  | 'libro'
  | 'retenciones'
  | 'banco'
  | 'cuentasDeBancos'
  | 'auditoria'
>;
