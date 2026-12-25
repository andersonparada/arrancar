import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { CierreDeCicloDto, VistaDeCierres } from '../../dto/cierre.dto.js';
import type { ReferenciasDeAplicaciones } from '../../puertos/aplicaciones.js';
import type { FechasAbiertas } from '../../puertos/asignaciones.js';
import type { CostosDePlanilla } from '../../puertos/costos-de-planilla.js';
import type { DevolucionesDeVariacion } from '../../puertos/devoluciones-de-variacion.js';
import type {
  ConfiguracionDeCierre,
  ConsultasDeCierres,
  ConsultasParaCerrar,
  InventarioParaCerrar,
  RepositorioDeCierres,
} from '../../puertos/cierres.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { ManoDeObraDePlanilla } from '../../puertos/mano-de-obra.js';
import type { RepartosSinElCiclo } from '../../puertos/repartos.js';
import type { ConsultasPlantaciones, RepositorioPlantaciones } from '../../puertos/repositorio-plantaciones.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import type { ConsultasCiclos } from '../../puertos/repositorio-ciclos.js';
import type { ComprobadorDeReapertura } from './comprobador-de-reapertura.js';
import type { RevisorDeRentaDelCierre } from './revisor-de-renta-del-cierre.js';

/** Lo que usan los casos de uso del cierre y la reapertura de los ciclos. */
export interface DependenciasDeCierres {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  publicadorDeEventos: PublicadorEventos;
  ciclos: RepositorioCiclos;
  plantaciones: RepositorioPlantaciones;
  /** La plantación con sus parcelas, tal como estaba, para la auditoría. */
  consultasDePlantaciones: ConsultasPlantaciones;
  consultasDeCiclos: ConsultasCiclos;
  auxiliar: AuxiliarDeCostos;
  repositorio: RepositorioDeCierres;
  consultas: ConsultasDeCierres;
  costos: ConsultasParaCerrar;
  inventario: InventarioParaCerrar;
  fechas: FechasAbiertas;
  configuracion: ConfiguracionDeCierre;
  renta: RevisorDeRentaDelCierre;
  /** Que reabrir no deje la parcela con el área doble. */
  reapertura: Pick<ComprobadorDeReapertura, 'comprobar'>;
  /** Para avisar de los repartos que no incluyeron a una formación reabierta. */
  repartos: RepartosSinElCiclo;
  /** Lo anotado en «El día de la cuadrilla» que todavía no es costo: mientras haya, no se cierra. */
  manoDeObra: ManoDeObraDePlanilla;
  /** Lo que la reapertura trae de vuelta de la variación de producción. */
  devoluciones: DevolucionesDeVariacion;
  costosDePlanilla: CostosDePlanilla;
  /** El tipo de inventario de cada insumo, para anunciar lo devuelto. */
  referencias: Pick<ReferenciasDeAplicaciones, 'insumos'>;
}

/** Los datos que todo evento de Cultivos lleva de su ciclo. */
export function baseDeEventoDe(ciclo: Ciclo, fecha: string) {
  const { id, empresaId, localidadId, cultivoId, clase } = ciclo.instantanea();
  return { empresaId: empresaId.valor, localidadId, cicloId: id.valor, cultivoId, claseDeCiclo: clase, fecha };
}

/** El cierre sin montos para quien no tiene `costos.ver` (cerrar y reabrir no los muestran). */
export function cierreParaVer(cierre: CierreDeCicloDto, vista: VistaDeCierres): CierreDeCicloDto {
  if (vista.verCostos) return cierre;
  return {
    ...cierre,
    costoReal: null,
    costoProvisional: null,
    perdidas: null,
    diferencia: null,
    ajustado: null,
    deterioro: null,
    absorbido: null,
    aResultados: null,
    ajustesDeRenta: cierre.ajustesDeRenta.map((ajuste) => ({
      ...{ ...ajuste, monto: null, valorUnitario: null, precioPropuesto: null },
    })),
    preciosDeReferencia: cierre.preciosDeReferencia.map((precio) => ({ ...precio, precio: null })),
  };
}
