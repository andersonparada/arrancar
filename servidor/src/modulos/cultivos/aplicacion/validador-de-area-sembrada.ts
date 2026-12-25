import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { RangoDeFechas } from '../dominio/area-disponible.js';
import {
  CicloInvalido,
  ParcelaNoDisponible,
  ParcelaSinSuperficieUtil,
  ParcelaSinUsoDeCultivo,
} from '../dominio/errores-de-ciclos.js';
import { usoAdmiteLaClase, type ClaseDeCiclo } from '../dominio/reglas-de-clase.js';
import type { TierraSembrada } from '../dominio/tierra-sembrada.js';
import type { ConversorDeSuperficies } from './conversor-de-superficies.js';
import { exigirQueQuepaEnLaRama } from './exigir-que-quepa-en-la-rama.js';
import type { LectorDeTierraSembrada } from './lector-de-tierra-sembrada.js';
import type {
  CandadosDeParcelas,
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
  tierra: Pick<LectorDeTierraSembrada, 'conAncestros' | 'de'>;
  superficies: Pick<ConversorDeSuperficies, 'paraMostrar'>;
  referencias: Pick<ReferenciasDeSiembras, 'ciclo'>;
}

/**
 * Comprueba las parcelas de un ciclo: toma el candado de cada una y de sus ancestros (así dos registros a la vez en un
 * terreno y en su división hacen fila), que estén activas, en la localidad, con uso de cultivo en la fecha de siembra,
 * y que el área de los ciclos abiertos que se traslapan quepa en la superficie útil de la parcela y de cada ancestro
 * (`diseno-cultivos.md` §3.3, `diseno-centros-de-costo.md` §4.2).
 */
export class ValidadorDeAreaSembrada {
  constructor(private readonly dependencias: DependenciasDelValidador) {}

  /**
   * @throws RecursoNoEncontrado si una parcela no existe o el operador no la ve.
   * @throws ParcelaNoDisponible, ParcelaSinUsoDeCultivo, ParcelaSinSuperficieUtil o AreaSembradaMayorQueUtil si no cumple.
   */
  async validar(operador: Operador, pedido: PedidoDeArea): Promise<void> {
    const tierra = await this.bloquearYLeer(operador, pedido);
    for (const parcela of pedido.parcelas) {
      const datos = await this.dependencias.parcelas.enFecha(operador, parcela.parcelaId, pedido.rango.desde);
      this.exigirDisponible(datos, pedido);
      if (pedido.asociadoACicloId !== null) {
        await this.exigirQueCabeEnElPrincipal(datos, parcela, pedido);
        continue;
      }
      if (datos.superficieUtilCentesimas === null) throw new ParcelaSinSuperficieUtil(datos.codigo, pedido.rango.desde);
      const siembra = { cicloId: pedido.excluirCicloId, rango: pedido.rango, parcelas: pedido.parcelas };
      const caso = { tierra, siembra, parcelaId: parcela.parcelaId };
      await exigirQueQuepaEnLaRama(this.dependencias.superficies, operador, caso);
    }
  }

  private async bloquearYLeer(operador: Operador, pedido: PedidoDeArea): Promise<TierraSembrada> {
    const { tierra, candados } = this.dependencias;
    const deLaSiembra = { parcelaIds: pedido.parcelas.map((p) => p.parcelaId), fecha: pedido.rango.desde };
    await candados.tomar(await tierra.conAncestros(operador, deLaSiembra));
    return tierra.de(operador, deLaSiembra);
  }

  /** Un ciclo asociado va sobre parcelas medidas del principal y con un área que no pasa la de este. */
  private async exigirQueCabeEnElPrincipal(
    parcela: ParcelaEnFecha,
    pedida: { parcelaId: string; areaCentesimas: number },
    { asociadoACicloId, rango }: PedidoDeArea,
  ): Promise<void> {
    if (parcela.superficieUtilCentesimas === null) throw new ParcelaSinSuperficieUtil(parcela.codigo, rango.desde);
    const principal = await this.dependencias.referencias.ciclo(asociadoACicloId!);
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
}
