import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { BaseDeLaCosecha } from '../../../dominio/base-de-la-cosecha.js';
import { baseDelContrato } from '../../../dominio/base-del-contrato.js';
import type { CosechaDelDia } from '../../../dominio/cosechas-por-contrato.js';
import type { ParcelaDeCiclo } from '../../../dominio/parcelas-de-siembra.js';
import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { ParcelasVisibles } from '../../puertos/siembras.js';
import { avisosDeLaBase } from './avisos-de-la-base.js';
import { fechaLegible } from './resumen-de-renta-del-contrato.js';

interface Entrada {
  fecha: string;
  contrato: ContratoDeRenta;
  contratos: readonly ContratoDeRenta[];
  /** Lo cosechado del producto de la cuenta. */
  cosechas: readonly CosechaDelDia[];
  parcelas: readonly ParcelaDeCiclo[];
  base: BaseDeLaCosecha;
  hayCosechas: boolean;
  producto: { nombre: string; unidad: string };
}

/** Lo cosechado de un producto que cuenta para un contrato, con lo que hay que avisar de ese reparto. */
export class CosechadoParaElContrato {
  /** `nombres`, para nombrar la parcela en los avisos; sin ellos se usa su identificador. */
  constructor(private readonly nombres?: ParcelasVisibles) {}

  /**
   * Parcela por parcela y dentro de la vigencia; nulo si el ciclo no tiene cosechas. Se explica la cuenta y se avisa lo
   * que cayó fuera de todo contrato de una parcela.
   */
  async de(operador: Operador, entrada: Entrada): Promise<{ cosechado: string | null; avisos: AvisoDeCierre[] }> {
    const { contrato, producto, fecha } = entrada;
    const base = baseDelContrato(contrato, entrada);
    const fuera = await this.avisosDeFuera(operador, { fuera: base.fuera, fecha });
    const cuenta = avisosDeLaBase(contrato, { base, unidad: producto.unidad, producto: producto.nombre });
    return { cosechado: base.total, avisos: [...fuera, ...cuenta] };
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
