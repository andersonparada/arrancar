import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type { ConsultasDeCobros, EntornoDelCobro } from '../../puertos/puertos-de-cobros.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { BancoDelRechazo, RepositorioDeRechazos } from '../../puertos/puertos-de-rechazos.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que necesita registrar el rechazo de un cheque. */
export interface DependenciasDeRechazar {
  guardia: GuardiaDeFunciones;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  rechazos: RepositorioDeRechazos;
  lecturas: ConsultasDeCobros;
  documentos: RepositorioDeDocumentos;
  movimientos: Pick<MovimientosDeDocumentos, 'tieneMovimientosVigentes'>;
  banco: BancoDelRechazo;
  libro: LibroDeVentasProcesado;
  entorno: Pick<EntornoDelCobro, 'bancosActivo'>;
}
