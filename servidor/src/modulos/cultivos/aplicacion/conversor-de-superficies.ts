import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ParcelaDeCiclo } from '../dominio/parcelas-de-siembra.js';
import { aCentesimasDeM2, type UnidadConCuerda } from '../dominio/superficie.js';
import type { SolicitudDeParcelaDeCiclo, SolicitudDeSuperficie } from './dto/ciclo.dto.js';
import type { ConfiguracionDeSuperficies } from './puertos/siembras.js';

/** Pasa lo que el usuario escribe (la cantidad en su unidad) a las centésimas de m² que se guardan. */
export class ConversorDeSuperficies {
  constructor(private readonly configuracion: ConfiguracionDeSuperficies) {}

  /**
   * @throws SuperficieInvalida si la cifra no es un número positivo, o UnidadSinVarasDeCuerda si faltan las varas.
   */
  async centesimas(operador: Operador, superficie: SolicitudDeSuperficie): Promise<number> {
    const origen = await this.origen(operador, superficie);
    return aCentesimasDeM2(superficie.cantidad, origen, await this.configuracion.factores(operador));
  }

  /** Una parcela de un ciclo: el área convertida y, tal como se escribió, la cantidad con su unidad. */
  async parcelaDeCiclo(
    operador: Operador,
    parcela: SolicitudDeParcelaDeCiclo,
    esAsociado = false,
  ): Promise<ParcelaDeCiclo> {
    const origen = await this.origen(operador, parcela);
    return {
      parcelaId: parcela.parcelaId,
      areaSembradaCentesimas: await this.centesimas(operador, parcela),
      cantidadOriginal: parcela.cantidad,
      unidadOriginal: parcela.unidad,
      varasPorLadoDeCuerda: origen.varasPorLadoDeCuerda,
      factorDeOcupacion: parcela.factorDeOcupacion ?? (esAsociado ? '0' : '1'),
    };
  }

  /** La cuerda usa las varas escritas o, si faltan, las de la configuración; las demás unidades no llevan varas. */
  private async origen(
    operador: Operador,
    { unidad, varasPorLadoDeCuerda }: SolicitudDeSuperficie,
  ): Promise<UnidadConCuerda> {
    if (unidad !== 'cuerda') return { unidad, varasPorLadoDeCuerda: null };
    return {
      unidad,
      varasPorLadoDeCuerda: varasPorLadoDeCuerda ?? (await this.configuracion.varasPorLadoDeCuerda(operador)),
    };
  }
}
