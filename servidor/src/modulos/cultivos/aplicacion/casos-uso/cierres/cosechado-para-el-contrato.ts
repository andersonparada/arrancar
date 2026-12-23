import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import { cosechadoDelContrato, type CosechaDelDia } from '../../../dominio/cosechas-por-contrato.js';
import type { ParcelaDeCiclo } from '../../../dominio/parcelas-de-siembra.js';
import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { ParcelasVisibles } from '../../puertos/siembras.js';
import { fechaLegible } from './resumen-de-renta-del-contrato.js';

interface Entrada {
  fecha: string;
  contrato: ContratoDeRenta;
  contratos: readonly ContratoDeRenta[];
  cosechas: readonly CosechaDelDia[];
  parcelas: readonly ParcelaDeCiclo[];
}

const avisoRepartida = (contrato: ContratoDeRenta): AvisoDeCierre => ({
  codigo: 'cosecha_repartida_por_area',
  mensaje: `La cosecha del ciclo se repartió entre sus parcelas por el área sembrada para calcular la renta del contrato ${contrato.numero}.`,
});

/** La cosecha se anota al ciclo entero: con varias parcelas, al contrato le toca la parte de las suyas. */
const repartidaEntreParcelas = (parcelas: readonly ParcelaDeCiclo[], contrato: ContratoDeRenta): boolean =>
  parcelas.length > 1 && parcelas.some((parcela) => contrato.parcelaIds.includes(parcela.parcelaId));

/** Lo cosechado de un producto que cuenta para un contrato, con lo que hay que avisar de ese reparto. */
export class CosechadoParaElContrato {
  /** `nombres`, para nombrar la parcela en los avisos; sin ellos se usa su identificador. */
  constructor(private readonly nombres?: ParcelasVisibles) {}

  /**
   * Parcela por parcela y dentro de la vigencia; nulo si el ciclo no tiene cosechas del producto. Lo que cayó fuera de
   * todo contrato de una parcela se avisa.
   */
  async de(operador: Operador, entrada: Entrada): Promise<{ cosechado: string | null; avisos: AvisoDeCierre[] }> {
    const { contrato, contratos, cosechas, parcelas, fecha } = entrada;
    const { total, fuera } = cosechadoDelContrato(contrato, { contratos, cosechas, parcelas });
    const avisos = await this.avisosDeFuera(operador, { fuera, fecha });
    if (total !== null && repartidaEntreParcelas(parcelas, contrato)) avisos.push(avisoRepartida(contrato));
    return { cosechado: total, avisos };
  }

  private async avisosDeFuera(
    operador: Operador,
    entrada: { fuera: readonly { fecha: string; numero: number; parcelaId: string }[]; fecha: string },
  ): Promise<AvisoDeCierre[]> {
    const avisos: AvisoDeCierre[] = [];
    for (const cosecha of entrada.fuera) {
      const parcela = await this.nombreDeParcela(operador, { parcelaId: cosecha.parcelaId, fecha: entrada.fecha });
      avisos.push({
        codigo: 'cosecha_fuera_de_contrato',
        mensaje: `La cosecha del ${fechaLegible(cosecha.fecha)} cae fuera del contrato ${cosecha.numero} (parcela ${parcela}); revise si se prorrogó.`,
      });
    }
    return avisos;
  }

  private async nombreDeParcela(operador: Operador, entrada: { parcelaId: string; fecha: string }): Promise<string> {
    if (!this.nombres) return entrada.parcelaId;
    try {
      return (await this.nombres.enFecha(operador, entrada.parcelaId, entrada.fecha)).nombre;
    } catch (error) {
      if (error instanceof RecursoNoEncontrado) return entrada.parcelaId;
      throw error;
    }
  }
}
