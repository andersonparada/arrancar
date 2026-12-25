import type { ConsultarRespaldoParaSoporte } from './consultar-respaldo-para-soporte.js';

/** La empresa solo sabe si están al día: el detalle del servidor es asunto de soporte. */
export class ConsultarRespaldoParaLaEmpresa {
  constructor(private readonly paraSoporte: ConsultarRespaldoParaSoporte) {}

  async ejecutar(): Promise<{ vigilado: boolean; alDia: boolean }> {
    const { vigilado, alDia } = await this.paraSoporte.ejecutar();
    return { vigilado, alDia };
  }
}
