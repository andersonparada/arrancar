import { AreaSembradaMayorQueUtil } from '../dominio/errores-de-ciclos.js';
import { areaOcupada, type OcupacionDeParcela } from '../dominio/area-disponible.js';
import type { OcupacionAbierta, ParcelaEnFecha } from '../aplicacion/puertos/siembras.js';
import type { PedidoDeArea } from '../aplicacion/validador-de-area-sembrada.js';

export const PARCELA_EN_FECHA: ParcelaEnFecha = {
  codigo: 'P',
  nombre: 'Parcela',
  localidadId: 'loc',
  activa: true,
  superficieUtilCentesimas: 1_000_000,
  uso: 'cultivo_anual',
};

/**
 * La ocupación de las parcelas en memoria, que también hace de validador del área: suma lo que ocupan los ciclos
 * abiertos del rango contra la superficie útil, como el validador real.
 */
export class OcupacionEnMemoria {
  ciclos: OcupacionAbierta[] = [];
  plantaciones: Array<{ codigo: string; desde: string }> = [];
  utilCentesimas = 1_000_000;

  async abiertasDe(): Promise<OcupacionAbierta[]> {
    return this.ciclos;
  }

  async plantacionesOcupantesDe(): Promise<Array<{ codigo: string; desde: string }>> {
    return this.plantaciones;
  }

  async validar(_operador: unknown, pedido: PedidoDeArea): Promise<void> {
    for (const parcela of pedido.parcelas) {
      const ocupada = areaOcupada(this.ciclos as OcupacionDeParcela[], pedido.rango) + parcela.areaCentesimas;
      if (ocupada > this.utilCentesimas)
        throw new AreaSembradaMayorQueUtil('P', { utilM2: String(this.utilCentesimas), ocupadaM2: String(ocupada) });
    }
  }
}
