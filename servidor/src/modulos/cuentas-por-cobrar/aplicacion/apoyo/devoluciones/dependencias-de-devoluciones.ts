import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type {
  AutorizacionesDeDevolucion,
  ConsultasDeDevoluciones,
  LiberacionesDeSaldo,
  NumeradorDeDevoluciones,
  OrdenesDeDevolucionAlBanco,
  RepositorioDeDevoluciones,
} from '../../puertos/puertos-de-devoluciones.js';
import type { SaldosDeCobros } from '../../puertos/puertos-de-saldo-a-favor.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { EntornoDelCobro } from '../../puertos/puertos-de-cobros.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';

/** El recurso con que se auditan las devoluciones. */
export const RECURSO_DE_DEVOLUCIONES = 'cuentas-por-cobrar.devoluciones';

export interface DependenciasDeDevolver {
  guardia: GuardiaDeFunciones;
  devoluciones: RepositorioDeDevoluciones;
  lecturas: ConsultasDeDevoluciones;
  numerador: NumeradorDeDevoluciones;
  saldos: SaldosDeCobros;
  liberaciones: LiberacionesDeSaldo;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  banco: OrdenesDeDevolucionAlBanco;
  entorno: Pick<EntornoDelCobro, 'bancosActivo' | 'cajaEncendida'>;
  autorizaciones: AutorizacionesDeDevolucion;
  clientes: { nombreDelCliente(clienteId: string): Promise<string | null> };
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  cargaInicial: CargaInicial;
}
