import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeAsignacion } from '../../../dominio/asignacion.js';
import { exigirFecha } from '../../../dominio/datos-de-ciclo.js';
import type { FechaDeAsignacion } from '../../../dominio/fecha-de-asignacion.js';
import { exigirMesYaEmpezado, montoDeRentaEnCentavos, primerDiaDelMes } from '../../../dominio/renta-en-especie.js';
import { ultimoDiaDelMes } from '../../../dominio/meses.js';
import type { UnidadDeArticulo } from '../../../dominio/reglas-de-articulo-de-renta.js';
import type { PoliticaDeRenta } from '../../../dominio/politica-de-renta.js';
import { fechaContableDelReparto } from '../../../dominio/reglas-de-reparto.js';
import type { AvisoDeAsignacion, SolicitudDeRentaEnEspecie } from '../../dto/asignacion.dto.js';
import type {
  ConfiguracionDeRenta,
  ContratosDeRenta,
  CosechadoParaRenta,
  RentasDelCiclo,
} from '../../puertos/renta-en-especie.js';
import { RevisorDeRentaEnEspecie, type RentaRevisada } from './revisar-renta-en-especie.js';
import type { AsignacionPreparada } from './preparar-asignacion.js';
import { DestinoDeAsignacion } from './destino-de-asignacion.js';
import type { DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

export type DependenciasDeRentaEnEspecie = DependenciasDeAsignaciones & {
  contratos: ContratosDeRenta;
  cosechado: CosechadoParaRenta;
  /** Los devengos del ciclo, para saber qué contratos entran en la cuenta de lo cosechado. */
  rentas: RentasDelCiclo;
  configuracion: ConfiguracionDeRenta;
};

/** El último día del mes sin pasar de hoy (como el reparto) o, si la empresa lo configura, el primero. */
function fechaContableDeRenta(entrada: { mes: string; hoy: string; politica: PoliticaDeRenta }): string {
  const { mes, hoy, politica } = entrada;
  return politica.fechaContable === 'primer_dia' ? mes : fechaContableDelReparto(ultimoDiaDelMes(mes), hoy);
}

/** Revisa que se pueda devengar la renta pedida y arma los datos de la asignación con origen `renta_en_especie`. */
export class PreparadorDeRentaEnEspecie {
  private readonly destino: DestinoDeAsignacion;
  private readonly revisor: RevisorDeRentaEnEspecie;

  constructor(private readonly dependencias: DependenciasDeRentaEnEspecie) {
    this.destino = new DestinoDeAsignacion(dependencias);
    this.revisor = new RevisorDeRentaEnEspecie(dependencias);
  }

  /**
   * Orden: destino (con su ciclo bloqueado), rubro, artículo, política de la empresa, contrato (con sus reglas) y fecha.
   * @throws RecursoNoEncontrado si el ciclo, la localidad, el rubro, el artículo o el contrato no existen o no se ven.
   * @throws HechoPosteriorAlOcupanteNuevo si el ciclo se reabrió y otro ocupa la parcela desde antes de la fecha contable.
   * @throws AsignacionInvalida si los números no sirven o el mes todavía no empieza.
   * @throws ErrorEsperado de `errores-de-renta-en-especie` según las reglas de §5.11 y la respuesta del 2026-12-14.
   */
  async preparar(operador: Operador, solicitud: SolicitudDeRentaEnEspecie): Promise<AsignacionPreparada> {
    const { ciclo, localidadId } = await this.destino.destino(solicitud);
    await this.destino.exigirRubro(solicitud.rubroId);
    const unidad = await this.dependencias.referencias.unidadDelArticulo(solicitud.articuloId);
    if (!unidad) throw new RecursoNoEncontrado('El artículo');
    exigirFecha(solicitud.mes, 'Mes de la renta');
    const hoy = await this.dependencias.reloj.hoy(operador);
    exigirMesYaEmpezado(solicitud.mes, hoy);
    const mes = primerDiaDelMes(solicitud.mes);
    const montoCentavos = montoDeRentaEnCentavos(solicitud.cantidad, solicitud.valorUnitario);
    const politica = await this.dependencias.configuracion.politica(operador);
    const porRevisar = { solicitud, mes, hoy, politica, ciclo, localidadId, unidad };
    const revisada = await this.revisor.revisar(operador, porRevisar);
    const fechaContable = fechaContableDeRenta({ mes, hoy, politica });
    ciclo?.exigirHechoAnteriorAlOcupanteNuevo(fechaContable);
    const fecha = await this.destino.fecha(operador, { fechaDelOrigen: fechaContable, ciclo });
    await this.destino.exigirDespuesDelInicio(operador, fecha.fecha);
    const avisos = [...avisosDe(fecha), ...revisada.avisos];
    const pacto = pactoDe(revisada, unidad);
    return { datos: this.datos({ solicitud, mes, localidadId, fecha, montoCentavos, pacto }), ciclo, avisos };
  }

  private datos(entrada: {
    solicitud: SolicitudDeRentaEnEspecie;
    mes: string;
    localidadId: string;
    fecha: FechaDeAsignacion;
    montoCentavos: number;
    pacto: ReturnType<typeof pactoDe>;
  }): DatosDeAsignacion {
    const { solicitud, mes, localidadId, fecha, montoCentavos, pacto } = entrada;
    const { cicloId, rubroId, observaciones } = solicitud;
    return {
      ...{ fecha: fecha.fecha, fechaDelOrigen: mes, localidadId, cicloId, rubroId, origen: 'renta_en_especie' },
      ...{ lineaDeDocumentoId: null, documentoDeCompraId: null, movimientoBancarioId: null },
      ...{ conceptoDeGastoId: null, conceptoBancarioId: null, montoCentavos, observaciones },
      ivaNoAcreditableCentavos: 0,
      renta: { ...rentaDe(solicitud), ...pacto, mes },
    };
  }
}

function rentaDe(solicitud: SolicitudDeRentaEnEspecie) {
  const { contratoId, cantidad, articuloId, valorUnitario } = solicitud;
  return { contratoId, cantidad, articuloId, valorUnitario };
}

/**
 * Lo pactado que la renta copia: en cantidad, la unidad es la del contrato; en porcentaje, la unidad base del artículo,
 * en la que va la cantidad.
 */
function pactoDe({ contrato, unaVezPorCiclo }: RentaRevisada, unidadBase: UnidadDeArticulo) {
  const { contraparteTerceroId, formaDeRenta, periodicidad, porcentajeDeCosecha } = contrato;
  const enCantidad = formaDeRenta === 'especie_cantidad';
  return {
    arrendadorTerceroId: contraparteTerceroId,
    formaDeRenta,
    periodicidad,
    porcentajeDeCosecha: enCantidad ? null : porcentajeDeCosecha,
    unidad: enCantidad ? contrato.unidadDeEspecie : unidadBase.nombre.trim(),
    unidadId: enCantidad ? contrato.unidadDeEspecieId : unidadBase.id,
    unaVezPorCiclo,
  };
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
