import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  FechaDeCierreAnterior,
  FechaDeCierreCerrada,
  MovimientoPosteriorAlCierre,
} from '../../../dominio/errores-de-cierres.js';
import type { PropuestaDeCierreDto, SolicitudDeCierre, VistaDeCierres } from '../../dto/cierre.dto.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';
import { precioComoTexto } from './precios-del-cierre.js';
import { FechaDelCierre } from './fecha-del-cierre.js';
import { PreparadorDelCierre, type CierrePreparado } from './preparar-cierre.js';

export class ProponerCierre {
  private readonly preparador: PreparadorDelCierre;
  private readonly fechas: FechaDelCierre;

  constructor(private readonly dependencias: DependenciasDeCierres) {
    this.preparador = new PreparadorDelCierre(dependencias);
    this.fechas = new FechaDelCierre(dependencias);
  }

  /**
   * Lo que haría el cierre con esa fecha, esos precios y esos ajustes, sin escribir nada: la diferencia, lo que va a
   * Inventarios, el deterioro, los devengos de ajuste de la renta y todos los avisos, para confirmarlos antes de cerrar.
   * Rechaza lo mismo que rechazaría el cierre. Sin `costos.ver` los montos, los valores y los precios salen nulos.
   * Devuelve además la fecha que la pantalla propone (`cultivos.cierre.fecha_sugerida`).
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws CierreDeFormacion, CicloNoAbierto, CicloSinCosecha, PrecioParaRepartirFaltante… igual que `CerrarCiclo`.
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; solicitud: SolicitudDeCierre; vista: VistaDeCierres },
  ): Promise<PropuestaDeCierreDto> {
    const { unidadDeTrabajo, ciclos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloExistente(ciclos, entrada.cicloId);
      const { verCostos } = entrada.vista;
      try {
        const preparado = await this.preparador.preparar(operador, { ciclo, solicitud: entrada.solicitud, verCostos });
        const fechaSugerida = await this.fechas.sugerida(operador, { ciclo, ultima: preparado.ultima });
        return { ...propuestaDe(preparado, verCostos), fechaSugerida, rechazoDeFecha: null };
      } catch (error) {
        if (!esRechazoDeFecha(error)) throw error;
        return this.conLaFechaRechazada(operador, { ciclo, solicitud: entrada.solicitud, error });
      }
    });
  }

  /**
   * La fecha pedida (o la de hoy) se rechazó, por ejemplo porque su período está cerrado: no hay con qué calcular la
   * liquidación, pero la pantalla necesita la fecha sugerida y el motivo para elegir otra.
   */
  private async conLaFechaRechazada(
    operador: Operador,
    entrada: { ciclo: Ciclo; solicitud: SolicitudDeCierre; error: ErrorEsperado },
  ): Promise<PropuestaDeCierreDto> {
    const { ciclo, solicitud, error } = entrada;
    const ultima = await this.preparador.ultimaFecha(ciclo);
    const fecha = solicitud.fecha ?? (await this.dependencias.reloj.hoy(operador));
    return {
      ...{ fecha, diferencia: null, ajustado: null, deterioro: null },
      ...{ ajustesDeRenta: [], preciosDeReferencia: [], avisos: [] },
      fechaSugerida: await this.fechas.sugerida(operador, { ciclo, ultima }),
      rechazoDeFecha: { codigo: error.codigo, mensaje: error.message, detalles: error.detalles ?? null },
    };
  }
}

const esRechazoDeFecha = (error: unknown): error is ErrorEsperado =>
  error instanceof FechaDeCierreCerrada ||
  error instanceof FechaDeCierreAnterior ||
  error instanceof MovimientoPosteriorAlCierre;

/** La propuesta que se muestra: sin `costos.ver` los montos, los valores y los precios salen nulos. */
function propuestaDe(
  preparado: CierrePreparado,
  verCostos: boolean,
): Omit<PropuestaDeCierreDto, 'fechaSugerida' | 'rechazoDeFecha'> {
  const { liquidacion, ajustesDeRenta, fecha, avisos } = preparado;
  const monto = (centavos: number) => (verCostos ? deCentavos(centavos) : null);
  return {
    fecha,
    diferencia: monto(liquidacion.diferenciaCentavos),
    ajustado: monto(liquidacion.ajustadoCentavos),
    deterioro: monto(liquidacion.deterioroCentavos),
    ajustesDeRenta: ajustesDeRenta.map((ajuste) => ({
      ...{ contratoId: ajuste.contratoId, sentido: ajuste.sentido, cantidad: ajuste.cantidad },
      ...{ cantidadPropuesta: ajuste.cantidadPropuesta, valorUnitario: verCostos ? ajuste.valorUnitario : null },
      monto: monto(ajuste.montoCentavos),
      motivo: ajuste.motivo,
    })),
    preciosDeReferencia: liquidacion.preciosUsados.map((usado) => ({
      articuloId: usado.articuloId,
      origen: usado.origen,
      precio: verCostos ? precioComoTexto(usado.precioEnMillonesimas) : null,
    })),
    avisos,
  };
}
