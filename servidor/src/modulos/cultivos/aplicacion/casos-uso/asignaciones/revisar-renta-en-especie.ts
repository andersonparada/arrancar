import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { RentaFueraDeLaVidaDelCiclo, RentaYaDevengada } from '../../../dominio/errores-de-renta-en-especie.js';
import { periodoDeRenta } from '../../../dominio/periodo-de-renta.js';
import type { AvisoDeRenta, PoliticaDeRenta } from '../../../dominio/politica-de-renta.js';
import { avisoDeUnidadDistinta, revisarArticuloDeRenta } from '../../../dominio/reglas-de-articulo-de-renta.js';
import { exigirContratoDeRenta, exigirDentroDeLoPactado } from '../../../dominio/reglas-de-renta-en-especie.js';
import {
  avisoDePorcentajeSobreLoEsperado,
  exigirCicloYUnaVezPorCiclo,
  exigirPorcentajeDentroDeLaCosecha,
  revisarTopeDeRentaPorCosecha,
} from '../../../dominio/reglas-de-renta-por-cosecha.js';
import {
  motivoFueraDeLaVida,
  revisarMezclaDeDestinos,
  type CicloDeRenta,
  type RentaDelContrato,
} from '../../../dominio/vida-de-renta.js';
import type { SolicitudDeRentaEnEspecie } from '../../dto/asignacion.dto.js';
import { avisosDeLaBase } from '../cierres/avisos-de-la-base.js';
import { CalculoDeLaBase, type BaseDelContrato } from '../cierres/calculo-de-la-base.js';
import type { DependenciasDeRentaEnEspecie } from './preparar-renta-en-especie.js';

/** Lo que se sabe del devengo que se quiere revisar. */
export interface RentaPorRevisar {
  solicitud: SolicitudDeRentaEnEspecie;
  /** Primer día del mes. */
  mes: string;
  hoy: string;
  politica: PoliticaDeRenta;
  ciclo: Ciclo | null;
  localidadId: string;
}

/** Las reglas de §5.11 sobre el contrato: lo que cuenta como renta válida, su tope y los avisos que no impiden devengarla. */
export class RevisorDeRentaEnEspecie {
  private readonly calculo: CalculoDeLaBase;

  constructor(private readonly dependencias: DependenciasDeRentaEnEspecie) {
    this.calculo = new CalculoDeLaBase(dependencias);
  }

  /**
   * Toma el candado del contrato y revisa todo: que sirva, que no esté devengada, la vida del ciclo, los topes por
   * forma de renta, la mezcla de destinos y el artículo.
   * @returns los avisos que no impiden devengar.
   * @throws ErrorEsperado de las reglas de renta en especie.
   */
  async revisar(operador: Operador, renta: RentaPorRevisar): Promise<AvisoDeRenta[]> {
    const { solicitud, mes, ciclo, localidadId, politica } = renta;
    const { repositorio, contratos } = this.dependencias;
    await repositorio.bloquearRentasDelContrato(solicitud.contratoId);
    const contrato = await contratos.obtener(operador, solicitud.contratoId);
    const parcelasDelCiclo = ciclo ? ciclo.instantanea().parcelas.map(({ parcelaId }) => parcelaId) : null;
    exigirContratoDeRenta(contrato, { mes, destino: { localidadId, parcelasDelCiclo } });
    await this.exigirSinDevengar({ contrato, renta });
    const rentas = await repositorio.rentasDelContrato(contrato.contratoId);
    const { destino, avisosDeCosecha } = await this.destinoDeRenta(operador, { ciclo, contrato, renta });
    const conCosecha = destino?.cosechado !== undefined && destino.cosechado !== null;
    exigirCicloYUnaVezPorCiclo(contrato, { politica, rentas, cicloId: solicitud.cicloId, conCosecha });
    return [
      ...this.avisosDeVida(destino, renta),
      ...this.avisosDeTopes({ contrato, rentas, destino, renta }),
      ...revisarMezclaDeDestinos(contrato, { rentas, mes, cicloDestino: destino }),
      ...(await this.avisosDeArticulo({ contrato, rentas, renta })),
      ...avisosDeCosecha,
    ];
  }

  private async exigirSinDevengar(entrada: { contrato: ContratoDeRenta; renta: RentaPorRevisar }): Promise<void> {
    const { contrato, renta } = entrada;
    const { repositorio } = this.dependencias;
    const { contratoId } = contrato;
    const { mes, solicitud, localidadId } = renta;
    if (await repositorio.existeRentaVigente({ contratoId, mes, cicloId: solicitud.cicloId, localidadId }))
      throw new RentaYaDevengada();
    const yaDevengada = await repositorio.cantidadDevengadaEnPeriodo({ contratoId, ...periodoDeRenta(contrato, mes) });
    exigirDentroDeLoPactado(contrato, { yaDevengada, cantidad: solicitud.cantidad });
  }

  /** El ciclo destino como lo ven las reglas (nulo en la bolsa común), con la misma cuenta de lo cosechado del cierre. */
  private async destinoDeRenta(
    operador: Operador,
    entrada: { ciclo: Ciclo | null; contrato: ContratoDeRenta; renta: RentaPorRevisar },
  ): Promise<{ destino: CicloDeRenta | null; avisosDeCosecha: AvisoDeRenta[] }> {
    const { ciclo, contrato, renta } = entrada;
    if (!ciclo) return { destino: null, avisosDeCosecha: [] };
    if (contrato.formaDeRenta !== 'especie_porcentaje')
      return { destino: await this.cicloDeRenta(ciclo, null), avisosDeCosecha: [] };
    const base = await this.baseDelContrato(operador, { ciclo, contrato, renta });
    const { unidad } = await this.dependencias.rentas.descripcionDeArticulo(renta.solicitud.articuloId);
    const avisosDeCosecha = avisosDeLaBase(contrato, { base, unidad });
    return { destino: await this.cicloDeRenta(ciclo, base.total), avisosDeCosecha };
  }

  private async baseDelContrato(
    operador: Operador,
    entrada: { ciclo: Ciclo; contrato: ContratoDeRenta; renta: RentaPorRevisar },
  ): Promise<BaseDelContrato> {
    const { ciclo, contrato, renta } = entrada;
    const otros = await this.calculo.contratosDelCiclo(operador, { ciclo, fecha: renta.hoy });
    const contratos = [contrato, ...otros.filter((otro) => otro.contratoId !== contrato.contratoId)];
    const { articuloId } = renta.solicitud;
    const baseVigente = renta.politica.baseDeLaCosecha;
    return this.calculo.delContrato({ ciclo, contrato, contratos, articuloId, baseVigente });
  }

  private async cicloDeRenta(ciclo: Ciclo, cosechado: string | null): Promise<CicloDeRenta> {
    const propiedades = ciclo.instantanea();
    const { fechaDeSiembra, fechaDeSiembraPlaneada, fechaDeCierre, fechaDeCosechaEsperada } = propiedades;
    return {
      cicloId: propiedades.id.valor,
      parcelas: propiedades.parcelas.map(({ parcelaId }) => parcelaId),
      desde: fechaDeSiembra ?? fechaDeSiembraPlaneada,
      hasta: fechaDeCierre ?? fechaDeCosechaEsperada,
      cierre: fechaDeCierre,
      primerCosto: await this.dependencias.auxiliar.primerCostoVigente(propiedades.id.valor),
      produccionEsperada: propiedades.produccionEsperada,
      cosechado,
    };
  }

  private avisosDeVida(destino: CicloDeRenta | null, renta: RentaPorRevisar): AvisoDeRenta[] {
    if (destino === null) return [];
    const motivo = motivoFueraDeLaVida(destino, renta);
    if (motivo === null) return [];
    if (renta.politica.fueraDeLaVidaDelCiclo === 'bloquear') throw new RentaFueraDeLaVidaDelCiclo(motivo);
    return [{ codigo: 'renta_fuera_de_la_vida_del_ciclo', mensaje: `El mes no cae en la vida del ciclo: ${motivo}.` }];
  }

  private avisosDeTopes(entrada: {
    contrato: ContratoDeRenta;
    rentas: readonly RentaDelContrato[];
    destino: CicloDeRenta | null;
    renta: RentaPorRevisar;
  }): AvisoDeRenta[] {
    const { contrato, rentas, destino, renta } = entrada;
    if (destino === null) return [];
    const { cantidad } = renta.solicitud;
    exigirPorcentajeDentroDeLaCosecha(contrato, { politica: renta.politica, rentas, ciclo: destino, cantidad });
    return [
      ...revisarTopeDeRentaPorCosecha(contrato, { politica: renta.politica, rentas, ciclo: destino, cantidad }),
      ...avisoDePorcentajeSobreLoEsperado(contrato, { rentas, ciclo: destino, cantidad }),
    ];
  }

  private async avisosDeArticulo(entrada: {
    contrato: ContratoDeRenta;
    rentas: readonly RentaDelContrato[];
    renta: RentaPorRevisar;
  }): Promise<AvisoDeRenta[]> {
    const { contrato, rentas, renta } = entrada;
    const { articuloId, confirmarArticuloDistinto } = renta.solicitud;
    const distinto = revisarArticuloDeRenta(
      { politica: renta.politica, rentas, articuloId },
      confirmarArticuloDistinto === true,
    );
    const unidad = await this.dependencias.referencias.unidadDelArticulo(articuloId);
    return [...distinto, ...avisoDeUnidadDistinta(contrato, unidad)];
  }
}
