import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import type { CompraYaContada } from '../../../dominio/compra-ya-contada.js';
import type { CargaInicialDeLaEmpresa, ReferenciasDeSaldoInicial } from '../../puertos/carga-inicial.js';
import type { FechaDeInicioContable, OrigenesDeCosto } from '../../puertos/asignaciones.js';
import type {
  ConfiguracionDeYaContado,
  ConsultasDeComprasYaContadas,
  MesesContables,
  RepositorioDeComprasYaContadas,
} from '../../puertos/compras-ya-contadas.js';
import type { AuxiliarDeCostos, FechaDeInicioDeLaEmpresa } from '../../puertos/labores.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';

/** Lo que usan los casos de uso de «ya está contado». */
export interface DependenciasDeYaContado {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  publicadorDeEventos: PublicadorEventos;
  ciclos: RepositorioCiclos;
  auxiliar: AuxiliarDeCostos;
  origenes: OrigenesDeCosto;
  repositorio: RepositorioDeComprasYaContadas;
  consultas: ConsultasDeComprasYaContadas;
  configuracion: ConfiguracionDeYaContado;
  referencias: Pick<ReferenciasDeSaldoInicial, 'nombreDeRubro'>;
  cargaInicial: CargaInicialDeLaEmpresa;
  fechaDeInicio: FechaDeInicioDeLaEmpresa;
  fechaDeInicioContable: FechaDeInicioContable;
  mesesContables: MesesContables;
}

/** Lo que dicen los eventos de una marca. */
export function datosDeEventoDeYaContado(
  marca: CompraYaContada,
  documento: string,
): EventosDominio['cultivos.compra_ya_contada'] {
  const p = marca.instantanea();
  return {
    empresaId: p.empresaId.valor,
    localidadId: p.localidadId,
    cicloId: p.cicloId,
    compraYaContadaId: p.id.valor,
    origenDocumentoId: p.documentoDeCompraId,
    lineaDeDocumentoId: p.lineaDeDocumentoId,
    documento,
    conceptoDeGastoId: p.conceptoDeGastoId,
    fechaDelOrigen: p.fechaDelOrigen,
    montoCentavos: p.montoCentavos,
    baseCentavos: p.montoCentavos - p.ivaNoAcreditableCentavos,
    ivaNoAcreditableCentavos: p.ivaNoAcreditableCentavos,
  };
}
