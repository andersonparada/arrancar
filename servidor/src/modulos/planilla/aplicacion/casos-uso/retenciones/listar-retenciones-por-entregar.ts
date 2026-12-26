import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { RetencionesPorEntregarDto } from '../../dto/retencion.dto.js';
import type { ReasignacionPorPagar } from '../../puertos/puertos-de-retenciones.js';
import {
  aFaltaInformarDto,
  aReasignacionDto,
  aRetencionDto,
  aSinComprobanteDto,
  cifraSegun,
  seguida,
  type LineaSeguida,
} from './a-dto-de-retencion.js';
import {
  estadoDeLasRetenciones,
  type DependenciasDelEstado,
  type LineaConEstado,
} from './estado-de-las-retenciones.js';

export interface DependenciasDeLaLista extends DependenciasDelEstado {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
}

/** Primero lo urgente y, después, lo que lleva más tiempo retenido. */
const porUrgencia = (a: LineaSeguida, b: LineaSeguida): number =>
  Number(b.seguimiento.urgente) - Number(a.seguimiento.urgente) ||
  a.linea.fechaDeDevengo.localeCompare(b.linea.fechaDeDevengo) ||
  a.linea.lineaId.localeCompare(b.linea.lineaId);

interface Vistazo {
  hoy: string;
  plazoEnDias: number;
  verMontos: boolean;
}

/** Las líneas con dinero por entregar y, aparte, las que todavía hay que informar al juzgado. */
function lineasYPendientes(lineas: readonly LineaConEstado[], { hoy, plazoEnDias, verMontos }: Vistazo) {
  const seguidas = lineas.map((linea) => seguida(linea, { hoy, plazoEnDias })).sort(porUrgencia);
  const pendientes = seguidas.filter((linea) => linea.estado.porPagar > 0);
  const cifra = cifraSegun(verMontos);
  return {
    lineas: pendientes.map((linea) => aRetencionDto(linea, { hoy, cifra })),
    faltaInformar: seguidas.filter((linea) => linea.seguimiento.porInformar.length > 0).map(aFaltaInformarDto),
    totalPorPagar: cifra(pendientes.reduce((suma, linea) => suma + linea.estado.porPagar, 0)),
  };
}

/** Suma lo que pasó de otra orden y falta pagar, que se cobra en el grupo de la que lo recibe. */
function conTraslados(
  lista: ReturnType<typeof lineasYPendientes>,
  { traslados, estado, verMontos }: { traslados: ReasignacionPorPagar[]; estado: LineaConEstado[]; verMontos: boolean },
) {
  const cifra = cifraSegun(verMontos);
  const deLineas = estado.reduce((suma, linea) => suma + linea.estado.porPagar, 0);
  const deTraslados = traslados.reduce((suma, { porPagarCentavos }) => suma + porPagarCentavos, 0);
  return {
    ...lista,
    reasignaciones: traslados.map((uno) => aReasignacionDto(uno, cifra)),
    totalPorPagar: cifra(deLineas + deTraslados),
  };
}

/**
 * Lo retenido para terceros que todavía no se entrega (§43.6), con sus pendientes: lo que falta informar al juzgado y los
 * pagos sin comprobante. Sale de las líneas, no de las órdenes vigentes. Sin `planilla.embargos.ver` los embargos no
 * salen y, sin `planilla.montos.ver`, las cifras van en nulo.
 */
export class ListarRetencionesPorEntregar {
  constructor(private readonly dependencias: DependenciasDeLaLista) {}

  /** @throws PlanillaFueraDeAlcance si de alguna persona no se ven todas sus órdenes. */
  ejecutar(operador: Operador, vista: VistaDeDescuentos): Promise<RetencionesPorEntregarDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { reloj, politicas, lector } = this.dependencias;
      const filtro = { conEmbargos: vista.verEmbargos };
      const estado = await estadoDeLasRetenciones(this.dependencias, operador, filtro);
      const hoy = await reloj.hoy(operador);
      const plazoEnDias = await politicas.diasParaResolver(operador);
      const sinComprobante = await lector.pagosSinComprobante(filtro);
      const traslados = vista.verEmbargos ? await lector.reasignacionesPorPagar() : [];
      return {
        ...conTraslados(lineasYPendientes(estado.lineas, { hoy, plazoEnDias, verMontos: vista.verMontos }), {
          traslados,
          estado: estado.lineas,
          verMontos: vista.verMontos,
        }),
        sinComprobante: sinComprobante.map((pago) =>
          aSinComprobanteDto(pago, { hoy, cifra: cifraSegun(vista.verMontos) }),
        ),
        plazoEnDias,
        incompleto: estado.incompleto,
        sinExcepcion: estado.sinExcepcion,
      };
    });
  }
}
