import type { RegimenDeIntereses } from '../aplicacion/puertos/puertos-de-intereses.js';
import { FotoFiscalDeLaEmpresaDrizzle } from './persistencia/foto-fiscal-de-la-empresa.drizzle.js';

/** El régimen de IVA del mes, leído de los datos fiscales de la empresa. */
export class RegimenDeInteresesEnLaEmpresa implements RegimenDeIntereses {
  async de(empresaId: string, fecha: string) {
    const { regimenIva } = await new FotoFiscalDeLaEmpresaDrizzle().de(empresaId, fecha);
    return { conIva: regimenIva === 'general', pequeno: regimenIva?.startsWith('pequeno') ?? false };
  }
}
