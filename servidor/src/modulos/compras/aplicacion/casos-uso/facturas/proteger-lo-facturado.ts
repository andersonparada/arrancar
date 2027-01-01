import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenCambiada } from '../../errores.js';
import type { RepositorioDeFacturas, VecinosDeLaFactura } from '../../puertos/facturas.js';

export interface ProteccionDeLoFacturado {
  /**
   * Antes de tomar la orden: toma las facturas ligadas a ella y revisa que ninguna esté autorizada o pagada. Devuelve
   * lo que se llama ya con la orden tomada, para ver que no se ligó otra mientras tanto.
   * @throws el error de Cuentas por pagar; la función devuelta, OrdenCambiada.
   */
  tomar(operador: Operador, ordenId: string): Promise<() => Promise<void>>;
}

export class ProtegerLoFacturado implements ProteccionDeLoFacturado {
  constructor(
    private readonly facturas: Pick<RepositorioDeFacturas, 'documentosDeLaOrden' | 'bloquearDocumentos'>,
    private readonly vecinos: VecinosDeLaFactura,
  ) {}

  async tomar(operador: Operador, ordenId: string): Promise<() => Promise<void>> {
    const documentos = await this.facturas.documentosDeLaOrden(ordenId);
    await this.facturas.bloquearDocumentos(documentos);
    for (const id of [...documentos].sort()) await this.vecinos.exigirLibre(operador, id);
    return async () => {
      const ahora = await this.facturas.documentosDeLaOrden(ordenId);
      if (ahora.some((id) => !documentos.includes(id))) throw new OrdenCambiada();
    };
  }
}
