import type { ConsultarServidorParaSoporte, EstadoDelServidor } from './consultar-servidor-para-soporte.js';

/** Lo mismo que ve soporte, salvo lo que solo él puede revisar (un certificado que no se deja leer). */
export class ConsultarServidorParaLaEmpresa {
  constructor(private readonly paraSoporte: ConsultarServidorParaSoporte) {}

  async ejecutar(horaDelAparato: Date | null): Promise<EstadoDelServidor> {
    const estado = await this.paraSoporte.ejecutar(horaDelAparato);
    return { ...estado, avisos: estado.avisos.filter((aviso) => aviso.tipo !== 'certificado_ilegible') };
  }
}
