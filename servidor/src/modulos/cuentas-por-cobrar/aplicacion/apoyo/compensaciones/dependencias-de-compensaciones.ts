import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { CabidaDeMovimientos } from '../../puertos/puertos-de-castigos.js';
import type { ConfiguracionDeCobros, RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';
import type {
  ConsultasDeCompensaciones,
  PagosPorCompensacion,
  PartesDeCompensacion,
  RepositorioDeCompensaciones,
  RetencionesPorCobrar,
} from '../../puertos/puertos-de-compensaciones.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';

export interface DependenciasDeCompensaciones {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  compensaciones: RepositorioDeCompensaciones;
  lecturas: ConsultasDeCompensaciones;
  partes: PartesDeCompensacion;
  retenciones: RetencionesPorCobrar;
  pagos: PagosPorCompensacion;
  cobros: RepositorioDeCobros;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  cargaInicial: CargaInicial;
  cabida: CabidaDeMovimientos;
  configuracion: ConfiguracionDeCobros;
}
