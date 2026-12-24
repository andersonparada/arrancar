import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AjusteDeRentaPropuesto } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  FechaDeCierreAnterior,
  FaltaLaManoDeObra,
  FechaDeCierreCerrada,
  MovimientoPosteriorAlCierre,
} from '../../../dominio/errores-de-cierres.js';
import { laboresSinPagar } from '../../../dominio/mano-de-obra-estimada.js';
import type {
  AjusteDeRentaDto,
  AvisoDeCierre,
  PropuestaDeCierreDto,
  SolicitudDeCierre,
  VistaDeCierres,
} from '../../dto/cierre.dto.js';
import { cicloParaLeer } from '../ciclos/dependencias-de-ciclos.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';
import { avisosParaVer } from './avisos-para-ver.js';
import { preciosDeLaPropuesta } from './precios-de-la-propuesta.js';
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
      const ciclo = await cicloParaLeer(ciclos, entrada.cicloId);
      const { vista } = entrada;
      const { verCostos } = vista;
      try {
        const preparado = await this.preparador.preparar(operador, { ciclo, solicitud: entrada.solicitud, verCostos });
        const fechaSugerida = await this.fechas.sugerida(operador, { ciclo, ultima: preparado.ultima });
        const preciosDeReferencia = await preciosDeLaPropuesta(this.dependencias.costos, { preparado, verCostos });
        const propuesta = propuestaDe(preparado, vista);
        const avisos = [...propuesta.avisos, ...(await this.avisoDeManoDeObra(operador, entrada.cicloId))];
        return { ...propuesta, avisos, preciosDeReferencia, fechaSugerida, rechazoDeFecha: null };
      } catch (error) {
        if (!esRechazoDeFecha(error)) throw error;
        return this.conLaFechaRechazada(operador, { ciclo, solicitud: entrada.solicitud, error });
      }
    });
  }

  /** Se avisa al proponer lo que el cierre va a rechazar: labores del día que Planilla no ha pagado (§10.3). */
  private async avisoDeManoDeObra(operador: Operador, cicloId: string): Promise<AvisoDeCierre[]> {
    const labores = await this.dependencias.manoDeObra.delCiclo(operador, cicloId);
    const pendientes = laboresSinPagar(labores ?? []);
    if (pendientes === 0) return [];
    const { codigo, message } = new FaltaLaManoDeObra(pendientes, 'siembra');
    return [
      {
        codigo: codigo as 'falta_la_mano_de_obra',
        mensaje: `${message} No se puede cerrar mientras Planilla no la pague.`,
      },
    ];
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
      ...{ ajustesDeRenta: [], preciosDeReferencia: [], avisos: [], diasParaDevengoAntiguo: 0 },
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
  vista: VistaDeCierres,
): Omit<PropuestaDeCierreDto, 'fechaSugerida' | 'rechazoDeFecha' | 'preciosDeReferencia'> {
  const { liquidacion, ajustesDeRenta, fecha, avisos, diasParaDevengoAntiguo } = preparado;
  const { verCostos } = vista;
  const monto = (centavos: number) => (verCostos ? deCentavos(centavos) : null);
  return {
    fecha,
    diferencia: monto(liquidacion.diferenciaCentavos),
    ajustado: monto(liquidacion.ajustadoCentavos),
    deterioro: monto(liquidacion.deterioroCentavos),
    ajustesDeRenta: ajustesDeRenta.map((ajuste) => ajusteParaVer(ajuste, verCostos)),
    diasParaDevengoAntiguo,
    avisos: avisosParaVer(avisos, vista),
  };
}

/** El ajuste de la renta como se muestra: sin `costos.ver` el valor, el monto y el precio propuesto salen nulos. */
function ajusteParaVer(ajuste: AjusteDeRentaPropuesto, verCostos: boolean): AjusteDeRentaDto {
  return {
    ...{ contratoId: ajuste.contratoId, numeroDeContrato: ajuste.numeroDeContrato, sentido: ajuste.sentido },
    arrendante: ajuste.arrendante,
    ...{ articuloId: ajuste.articuloId, articuloNombre: ajuste.articuloNombre, unidad: ajuste.unidad },
    ...{ mesDelUltimoDevengo: ajuste.mesDelUltimoDevengo, precioPropuesto: ajuste.precioPropuesto },
    ...{ cantidad: ajuste.cantidad, porcentaje: ajuste.porcentaje },
    ...{ cantidadPropuesta: ajuste.cantidadPropuesta, valorUnitario: verCostos ? ajuste.valorUnitario : null },
    monto: verCostos ? deCentavos(ajuste.montoCentavos) : null,
    motivo: ajuste.motivo,
    articuloDistinto: ajuste.articuloDistinto,
  };
}
