import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { areaOcupada, type RangoDeFechas } from '../dominio/area-disponible.js';
import {
  AreaSembradaMayorQueUtil,
  CicloInvalido,
  ParcelaNoDisponible,
  ParcelaSinSuperficieUtil,
  ParcelaSinUsoDeCultivo,
} from '../dominio/errores-de-ciclos.js';
import { idsOrdenados } from '../dominio/parcelas-de-siembra.js';
import { usoAdmiteLaClase, type ClaseDeCiclo } from '../dominio/reglas-de-clase.js';
import { centesimasATexto } from '../dominio/superficie.js';
import type {
  CandadosDeParcelas,
  OcupacionDeParcelas,
  ParcelaEnFecha,
  ParcelasVisibles,
  ReferenciasDeSiembras,
} from './puertos/siembras.js';

/** Lo que se pide comprobar de las parcelas de un ciclo o de una plantación. */
export interface PedidoDeArea {
  localidadId: string;
  clase: ClaseDeCiclo;
  rango: RangoDeFechas;
  /** Un ciclo asociado comparte el m² del principal: no suma al área ocupada, pero cabe en el de este. */
  asociadoACicloId: string | null;
  parcelas: ReadonlyArray<{ parcelaId: string; areaCentesimas: number }>;
  /** El ciclo que se está editando, para no contarlo contra sí mismo. */
  excluirCicloId: string | null;
}

export interface DependenciasDelValidador {
  parcelas: ParcelasVisibles;
  candados: CandadosDeParcelas;
  ocupacion: OcupacionDeParcelas;
  referencias: Pick<ReferenciasDeSiembras, 'ciclo'>;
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
      if (pedido.asociadoACicloId === null) await this.exigirQueCabe(datos, parcela, pedido);
      else await this.exigirQueCabeEnElPrincipal(datos, parcela, pedido.asociadoACicloId);
    }
  }

  /** Un ciclo asociado va sobre parcelas medidas del principal y con un área que no pasa la de este. */
  private async exigirQueCabeEnElPrincipal(
    parcela: ParcelaEnFecha,
    pedida: { parcelaId: string; areaCentesimas: number },
    principalId: string,
  ): Promise<void> {
    if (parcela.superficieUtilCentesimas === null) throw new ParcelaSinSuperficieUtil(parcela.codigo);
    const principal = await this.dependencias.referencias.ciclo(principalId);
    const deLaParcela = principal?.parcelas.find((p) => p.parcelaId === pedida.parcelaId);
    if (!deLaParcela) throw new CicloInvalido(`La parcela ${parcela.codigo} no es del ciclo principal.`);
    if (pedida.areaCentesimas > deLaParcela.areaCentesimas)
      throw new CicloInvalido(`El área en la parcela ${parcela.codigo} no puede pasar la del ciclo principal.`);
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
