import type { DuenosDeEmpresas } from '../../../../core/autorizacion/aplicacion/puertos/duenos-de-empresas.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type {
  AprobacionesDeBancos,
  AutorizacionesDeDevolucion,
  ConsultasDeDevoluciones,
  LiberacionesDeSaldo,
  NumeradorDeDevoluciones,
  OrdenesDeDevolucionAlBanco,
  RepositorioDeDevoluciones,
  SaldosDeDevolucionesDeVenta,
} from '../../puertos/puertos-de-devoluciones.js';
import type { SaldosDeCobros } from '../../puertos/puertos-de-saldo-a-favor.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { ConsultasDeCobros, EntornoDelCobro } from '../../puertos/puertos-de-cobros.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';

/** El recurso con que se auditan las devoluciones. */
export const RECURSO_DE_DEVOLUCIONES = 'cuentas-por-cobrar.devoluciones';

export interface DependenciasDeDevolver {
  guardia: GuardiaDeFunciones;
  devoluciones: RepositorioDeDevoluciones;
  lecturas: ConsultasDeDevoluciones;
  numerador: NumeradorDeDevoluciones;
  saldos: SaldosDeCobros;
  saldosDeDevoluciones: Pick<SaldosDeDevolucionesDeVenta, 'deNotaPorCompletar' | 'marcadoDeAbonos'>;
  permisosDeUsuario: PermisosDeUsuario;
  liberaciones: LiberacionesDeSaldo;
  documentos: RepositorioDeDocumentos;
  movimientos: MovimientosDeDocumentos;
  consultas: ConsultasDeDocumentos;
  banco: OrdenesDeDevolucionAlBanco;
  entorno: Pick<EntornoDelCobro, 'bancosActivo' | 'cajaEncendida'>;
  autorizaciones: AutorizacionesDeDevolucion;
  duenos: DuenosDeEmpresas;
  clientes: {
    nombreDelCliente(clienteId: string): Promise<string | null>;
    /** Todos los nombres con que se conoce al cliente: el que se muestra, la razón social, el comercial y el propio. */
    nombresDelCliente(clienteId: string): Promise<string[]>;
  };
  recibos: Pick<ConsultasDeCobros, 'buscar'>;
  aprobaciones: AprobacionesDeBancos;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  cargaInicial: CargaInicial;
}
