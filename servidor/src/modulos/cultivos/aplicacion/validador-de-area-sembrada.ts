import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { areaOcupada, type RangoDeFechas } from '../dominio/area-disponible.js';
import {
  AreaSembradaMayorQueUtil,
  ParcelaNoDisponible,
  ParcelaSinSuperficieUtil,
  ParcelaSinUsoDeCultivo,
} from '../dominio/errores-de-ciclos.js';
import { idsOrdenados } from '../dominio/parcelas-de-siembra.js';
import { usoAdmiteLaClase, type ClaseDeCiclo } from '../dominio/reglas-de-clase.js';
import { centesimasATexto } from '../dominio/superficie.js';
import type { CandadosDeParcelas, OcupacionDeParcelas, ParcelaEnFecha, ParcelasVisibles } from './puertos/siembras.js';

/** Lo que se pide comprobar de las parcelas de un ciclo o de una plantación. */
export interface PedidoDeArea {
  localidadId: string;
  clase: ClaseDeCiclo;
  rango: RangoDeFechas;
  /** Un ciclo asociado comparte el m² del principal: no suma al área ocupada. */
  asociado: boolean;
  parcelas: ReadonlyArray<{ parcelaId: string; areaCentesimas: number }>;
  /** El ciclo que se está editando, para no contarlo contra sí mismo. */
  excluirCicloId: string | null;
}

export interface DependenciasDelValidador {
  parcelas: ParcelasVisibles;
  candados: CandadosDeParcelas;
  ocupacion: OcupacionDeParcelas;
}

/**
 * Comprueba las parcelas de un ciclo: toma el candado de cada una (así dos registros a la vez no pasan los dos), que
 * estén activas, en la localidad, con uso de cultivo en la fecha de siembra, y que el área de los ciclos abiertos que se
 * traslapan quepa en la superficie útil (`diseno-cultivos.md` §3.3).
 */
export class ValidadorDeAreaSembrada {
  constructor(private readonly dependencias: DependenciasDelValidador) {}

  /**
   * @throws RecursoNoEncontrado si una parcela no existe o el operador no la ve.
   * @throws ParcelaNoDisponible, ParcelaSinUsoDeCultivo, ParcelaSinSuperficieUtil o AreaSembradaMayorQueUtil si no cumple.
   */
  async validar(operador: Operador, pedido: PedidoDeArea): Promise<void> {
    await this.dependencias.candados.tomar(idsOrdenados(pedido.parcelas));
    for (const parcela of pedido.parcelas) {
      const datos = await this.dependencias.parcelas.enFecha(operador, parcela.parcelaId, pedido.rango.desde);
      this.exigirDisponible(datos, pedido);
      if (!pedido.asociado) await this.exigirQueCabe(datos, parcela, pedido);
    }
  }

  private exigirDisponible(parcela: ParcelaEnFecha, pedido: PedidoDeArea): void {
    if (!parcela.activa) throw new ParcelaNoDisponible(parcela.codigo, 'está inactiva');
    if (parcela.localidadId !== pedido.localidadId)
      throw new ParcelaNoDisponible(parcela.codigo, 'es de otra localidad');
    if (!usoAdmiteLaClase(parcela.uso, pedido.clase)) throw new ParcelaSinUsoDeCultivo(parcela.codigo, parcela.uso);
  }

  private async exigirQueCabe(
    parcela: ParcelaEnFecha,
    pedida: { parcelaId: string; areaCentesimas: number },
    pedido: PedidoDeArea,
  ): Promise<void> {
    if (parcela.superficieUtilCentesimas === null) throw new ParcelaSinSuperficieUtil(parcela.codigo);
    const abiertas = await this.dependencias.ocupacion.abiertasDe(pedida.parcelaId, pedido.excluirCicloId);
    const ocupada = areaOcupada(abiertas, pedido.rango) + pedida.areaCentesimas;
    if (ocupada > parcela.superficieUtilCentesimas) {
      throw new AreaSembradaMayorQueUtil(parcela.codigo, {
        utilM2: centesimasATexto(parcela.superficieUtilCentesimas),
        ocupadaM2: centesimasATexto(ocupada),
      });
    }
  }
}
