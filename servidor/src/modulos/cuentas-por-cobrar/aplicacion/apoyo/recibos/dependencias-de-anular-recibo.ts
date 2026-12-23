import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type { RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { CatalogoDeCaja, RepositorioDeMovimientos } from '../../puertos/puertos-de-movimientos.js';
import type { RepositorioDeTurnos } from '../../puertos/puertos-de-turnos.js';
import type { AnulacionDeCobros } from '../../puertos/puertos-de-venta-en-cartera.js';
import type { DependenciasDeAutorizarAnulacion } from '../autorizaciones/autorizar-anulacion.js';

export interface DependenciasDeAnularRecibo extends DependenciasDeAutorizarAnulacion {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  publicadorEventos: PublicadorEventos;
  anulacion: AnulacionDeCobros;
  movimientos: RepositorioDeMovimientos;
  catalogo: CatalogoDeCaja;
  turnos: RepositorioDeTurnos;
  cajas: RepositorioDeCajas;
  documentos: RepositorioDeDocumentos;
  movimientosDeDocumentos: MovimientosDeDocumentos;
  libro: LibroDeVentasProcesado;
}
