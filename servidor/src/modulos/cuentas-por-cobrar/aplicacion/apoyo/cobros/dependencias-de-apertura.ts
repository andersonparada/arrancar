import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ConsultasDeCobros, RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { CabidaDeMovimientos } from '../../puertos/puertos-de-castigos.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { CargaInicial, RepositorioDeSaldosIniciales } from '../../puertos/puertos-de-saldos-iniciales.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que necesita dar por cobrado un saldo inicial con la cuenta de apertura. */
export interface DependenciasDeApertura {
  guardia: GuardiaDeFunciones;
  publicadorEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  cobros: RepositorioDeCobros;
  lecturas: ConsultasDeCobros;
  cargaInicial: CargaInicial;
  cabida: CabidaDeMovimientos;
  saldosIniciales: Pick<RepositorioDeSaldosIniciales, 'tieneMovimientos'>;
}
