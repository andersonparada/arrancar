import type { AvisoDelServidor } from '../../dominio/avisos-del-servidor.js';
import type { ConsultarServidorParaSoporte, EstadoDelServidor } from './consultar-servidor-para-soporte.js';

/** El reloj se compara con el aparato de quien pregunta; de lo demás solo sabe que hay algo que atender. */
export type AvisoParaLaEmpresa = Extract<AvisoDelServidor, { tipo: 'reloj' }> | { tipo: 'atencion' };

export interface EstadoDelServidorParaLaEmpresa {
  vigilado: boolean;
  version: null;
  avisos: AvisoParaLaEmpresa[];
}

/**
 * La empresa no recibe cifras, fechas ni la versión: el detalle del servidor, que puede ser compartido, es asunto de
 * soporte. Un certificado que no se deja leer solo lo revisa él y no se le menciona.
 */
export class ConsultarServidorParaLaEmpresa {
  constructor(private readonly paraSoporte: ConsultarServidorParaSoporte) {}

  async ejecutar(horaDelAparato: Date | null): Promise<EstadoDelServidorParaLaEmpresa> {
    const estado = await this.paraSoporte.ejecutar(horaDelAparato);
    return { vigilado: estado.vigilado, version: null, avisos: resumir(estado) };
  }
}

function resumir({ avisos }: EstadoDelServidor): AvisoParaLaEmpresa[] {
  const atender = avisos.some(({ tipo }) => tipo === 'disco' || tipo === 'certificado');
  const delReloj = avisos.filter((aviso) => aviso.tipo === 'reloj');
  return atender ? [{ tipo: 'atencion' }, ...delReloj] : delReloj;
}
