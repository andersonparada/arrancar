import type { EmpresaDelCastigo } from '../aplicacion/puertos/puertos-de-castigos.js';
import { ConsultasParaVenderDrizzle } from './persistencia/consultas-para-vender.drizzle.js';
import { FotoFiscalDeLaEmpresaDrizzle } from './persistencia/foto-fiscal-de-la-empresa.drizzle.js';

/** El régimen de ISR del mes y la inscripción en el IVA, que se leen aunque Libro de compras esté apagado. */
export class EmpresaDelCastigoDrizzle implements EmpresaDelCastigo {
  private readonly foto = new FotoFiscalDeLaEmpresaDrizzle();
  private readonly consultas = new ConsultasParaVenderDrizzle();

  async regimenIsr(empresaId: string, fecha: string): Promise<string> {
    return (await this.foto.de(empresaId, fecha)).regimenIsr ?? 'sin_datos';
  }

  estaInscrita(empresaId: string): Promise<boolean> {
    return this.consultas.estaInscrita(empresaId);
  }
}
