import type { ProblemaDeRespaldo } from '../../dominio/estado-del-respaldo.js';
import type { ConsultarRespaldoParaSoporte } from './consultar-respaldo-para-soporte.js';

/** Falta configurar la copia externa: eso solo lo resuelve soporte y a la empresa no se le avisa. */
const soloFaltaLaExterna = (problemas: ProblemaDeRespaldo[]): boolean =>
  problemas.length > 0 &&
  problemas.every(({ copia, problema }) => copia === 'externa' && problema === 'sin_configurar');

/** La empresa solo sabe si están al día y si debe avisarlo: el detalle del servidor es asunto de soporte. */
export class ConsultarRespaldoParaLaEmpresa {
  constructor(private readonly paraSoporte: ConsultarRespaldoParaSoporte) {}

  async ejecutar(): Promise<{ vigilado: boolean; alDia: boolean; avisar: boolean }> {
    const { vigilado, alDia, problemas } = await this.paraSoporte.ejecutar();
    return { vigilado, alDia, avisar: !alDia && !soloFaltaLaExterna(problemas) };
  }
}
