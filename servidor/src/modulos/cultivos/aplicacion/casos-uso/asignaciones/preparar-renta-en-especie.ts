import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeAsignacion } from '../../../dominio/asignacion.js';
import { exigirFecha } from '../../../dominio/datos-de-ciclo.js';
import { RentaYaDevengada } from '../../../dominio/errores-de-renta-en-especie.js';
import type { FechaDeAsignacion } from '../../../dominio/fecha-de-asignacion.js';
import { exigirMesYaEmpezado, montoDeRentaEnCentavos, primerDiaDelMes } from '../../../dominio/renta-en-especie.js';
import { periodoDeRenta } from '../../../dominio/periodo-de-renta.js';
import { exigirContratoDeRenta, exigirDentroDeLoPactado } from '../../../dominio/reglas-de-renta-en-especie.js';
import type { AvisoDeAsignacion, SolicitudDeRentaEnEspecie } from '../../dto/asignacion.dto.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { ContratosDeRenta } from '../../puertos/renta-en-especie.js';
import type { AsignacionPreparada } from './preparar-asignacion.js';
import { DestinoDeAsignacion } from './destino-de-asignacion.js';
import type { DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

export type DependenciasDeRentaEnEspecie = DependenciasDeAsignaciones & { contratos: ContratosDeRenta };

/** Revisa que se pueda devengar la renta pedida y arma los datos de la asignación con origen `renta_en_especie`. */
export class PreparadorDeRentaEnEspecie {
  private readonly destino: DestinoDeAsignacion;

  constructor(private readonly dependencias: DependenciasDeRentaEnEspecie) {
    this.destino = new DestinoDeAsignacion(dependencias);
  }

  /**
   * Orden: destino (con su ciclo bloqueado), rubro, artículo, contrato (con sus reglas), que no esté ya devengada y fecha.
   * @throws RecursoNoEncontrado si el ciclo, la localidad, el rubro, el artículo o el contrato no existen o no se ven.
   * @throws AsignacionInvalida si los números no sirven o el mes todavía no empieza.
   * @throws ContratoSinRentaEnEspecie, RentaFueraDelContrato, RentaYaDevengada o RentaExcedeLoPactado según las reglas de §5.11.
   */
  async preparar(operador: Operador, solicitud: SolicitudDeRentaEnEspecie): Promise<AsignacionPreparada> {
    const { ciclo, localidadId } = await this.destino.destino(solicitud);
    await this.destino.exigirRubro(solicitud.rubroId);
    if (!(await this.dependencias.referencias.articuloExiste(solicitud.articuloId)))
      throw new RecursoNoEncontrado('El artículo');
    exigirFecha(solicitud.mes, 'Mes de la renta');
    exigirMesYaEmpezado(solicitud.mes, await this.dependencias.reloj.hoy(operador));
    const mes = primerDiaDelMes(solicitud.mes);
    const montoCentavos = montoDeRentaEnCentavos(solicitud.cantidad, solicitud.valorUnitario);
    const parcelasDelCiclo = ciclo ? ciclo.instantanea().parcelas.map(({ parcelaId }) => parcelaId) : null;
    await this.exigirContrato(operador, { solicitud, mes, destino: { localidadId, parcelasDelCiclo } });
    const fecha = await this.destino.fecha(operador, { fechaDelOrigen: mes, ciclo });
    await this.destino.exigirDespuesDelInicio(operador, fecha.fecha);
    return { datos: this.datos({ solicitud, mes, localidadId, fecha, montoCentavos }), ciclo, avisos: avisosDe(fecha) };
  }

  private async exigirContrato(
    operador: Operador,
    entrada: {
      solicitud: SolicitudDeRentaEnEspecie;
      mes: string;
      destino: Parameters<typeof exigirContratoDeRenta>[1]['destino'];
    },
  ): Promise<void> {
    const { solicitud, mes, destino } = entrada;
    await this.dependencias.repositorio.bloquearRentasDelContrato(solicitud.contratoId);
    const contrato = await this.dependencias.contratos.obtener(operador, solicitud.contratoId);
    exigirContratoDeRenta(contrato, { mes, destino });
    await this.exigirSinDevengar({ contrato, mes, solicitud, localidadId: destino.localidadId });
  }

  private async exigirSinDevengar(entrada: {
    contrato: ContratoDeRenta;
    mes: string;
    solicitud: SolicitudDeRentaEnEspecie;
    localidadId: string;
  }): Promise<void> {
    const { contrato, mes, solicitud, localidadId } = entrada;
    const { repositorio } = this.dependencias;
    const { contratoId } = contrato;
    if (await repositorio.existeRentaVigente({ contratoId, mes, cicloId: solicitud.cicloId, localidadId }))
      throw new RentaYaDevengada();
    const yaDevengada = await repositorio.cantidadDevengadaEnPeriodo({ contratoId, ...periodoDeRenta(contrato, mes) });
    exigirDentroDeLoPactado(contrato, { yaDevengada, cantidad: solicitud.cantidad });
  }

  private datos(entrada: {
    solicitud: SolicitudDeRentaEnEspecie;
    mes: string;
    localidadId: string;
    fecha: FechaDeAsignacion;
    montoCentavos: number;
  }): DatosDeAsignacion {
    const { solicitud, mes, localidadId, fecha, montoCentavos } = entrada;
    const { cicloId, rubroId, observaciones } = solicitud;
    return {
      ...{ fecha: fecha.fecha, fechaDelOrigen: mes, localidadId, cicloId, rubroId, origen: 'renta_en_especie' },
      ...{ lineaDeDocumentoId: null, documentoDeCompraId: null, movimientoBancarioId: null },
      ...{ conceptoDeGastoId: null, conceptoBancarioId: null, montoCentavos, observaciones },
      renta: { ...rentaDe(solicitud), mes },
    };
  }
}

function rentaDe(solicitud: SolicitudDeRentaEnEspecie) {
  const { contratoId, cantidad, articuloId, valorUnitario } = solicitud;
  return { contratoId, cantidad, articuloId, valorUnitario };
}

function avisosDe(fecha: FechaDeAsignacion): AvisoDeAsignacion[] {
  if (!fecha.movidaAPeriodoAbierto || !fecha.fechaOriginal) return [];
  return [
    {
      codigo: 'fecha_movida_a_periodo_abierto',
      mensaje: `El período de la fecha ${fecha.fechaOriginal} ya está cerrado: la renta quedó en el primer día abierto.`,
      fechaOriginal: fecha.fechaOriginal,
    },
  ];
}
