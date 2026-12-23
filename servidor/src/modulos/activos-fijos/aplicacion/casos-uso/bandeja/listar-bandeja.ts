import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { BandejaDto, FiltrosDeBandeja, LineaDeBandejaDto } from '../../dto/bandeja.dto.js';
import type { FilaDeBandeja } from '../../puertos/consultas-bandeja.js';
import type { DependenciasDeBandeja } from './dependencias-de-bandeja.js';
import { fechaDeEfectoDeNota } from '../../../dominio/fecha-de-efecto-de-nota.js';

interface ReferenciasDeLaEmpresa {
  umbralCentavos: number;
  fechaDeInicio: string | null;
  hoy: string;
}

/** Pasa la fila de la base a la línea que ve el usuario: pendiente, «bajo el umbral» y «anterior al inicio». */
function lineaDeBandeja(
  { costoCentavos, capitalizadoCentavos, esActivoFijo, ...fila }: FilaDeBandeja,
  { umbralCentavos, fechaDeInicio, hoy }: ReferenciasDeLaEmpresa,
): LineaDeBandejaDto {
  const esNotaSinMarca = fila.tipoDeDocumento === 'nota_de_credito' && !esActivoFijo;
  const efecto = fechaDeEfectoDeNota(fila.fechaEmision, fechaDeInicio).fecha;
  return {
    ...fila,
    costo: deCentavos(costoCentavos),
    capitalizado: deCentavos(capitalizadoCentavos),
    pendiente: deCentavos(costoCentavos - capitalizadoCentavos),
    bajoElUmbral: umbralCentavos > 0 && costoCentavos > 0 && costoCentavos < umbralCentavos,
    anteriorALaFechaDeInicio: fechaDeInicio !== null && fila.fechaEmision < fechaDeInicio,
    aplicableAActivoDesde: esNotaSinMarca && efecto > hoy ? efecto : null,
  };
}

type Lectura = Pick<DependenciasDeBandeja, 'unidadDeTrabajo' | 'bandeja' | 'umbral' | 'cargaInicial' | 'reloj'>;

export class ListarBandeja {
  constructor(private readonly dependencias: Lectura) {}

  /**
   * Las líneas del libro con costo por capitalizar: marcadas como activo fijo (o de notas de crédito de facturas ya
   * capitalizadas), de documentos vigentes, sin descarte y con costo pendiente (diseño §6.2).
   */
  ejecutar(operador: Operador, filtros: FiltrosDeBandeja = {}): Promise<BandejaDto> {
    const { unidadDeTrabajo, bandeja, umbral, cargaInicial, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const filas = await bandeja.listar(filtros);
      const umbralCentavos = await umbral.paraEmpresa(operador);
      const { fechaDeInicio } = await cargaInicial.obtener(operador);
      const referencias = { umbralCentavos, fechaDeInicio, hoy: await reloj.hoy(operador) };
      return {
        umbral: umbralCentavos > 0 ? deCentavos(umbralCentavos) : null,
        fechaDeInicio,
        lineas: filas.map((fila) => lineaDeBandeja(fila, referencias)),
      };
    });
  }
}
