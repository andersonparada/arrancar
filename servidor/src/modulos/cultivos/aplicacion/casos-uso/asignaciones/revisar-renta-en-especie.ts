import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { RentaFueraDeLaVidaDelCiclo, RentaYaDevengada } from '../../../dominio/errores-de-renta-en-especie.js';
import { periodoDeRenta } from '../../../dominio/periodo-de-renta.js';
import type { AvisoDeRenta, PoliticaDeRenta } from '../../../dominio/politica-de-renta.js';
import {
  avisoDeUnidadDistinta,
  revisarArticuloDeRenta,
  type UnidadDeArticulo,
} from '../../../dominio/reglas-de-articulo-de-renta.js';
import { exigirContratoDeRenta, exigirDentroDeLoPactado } from '../../../dominio/reglas-de-renta-en-especie.js';
import {
  avisoDePorcentajeSobreLoEsperado,
  cosechadoEnLasParcelasDelContrato,
  exigirCicloYUnaVezPorCiclo,
  exigirPorcentajeDentroDeLaCosecha,
  revisarTopeDeRentaPorCosecha,
  seDevengaUnaVezPorCiclo,
} from '../../../dominio/reglas-de-renta-por-cosecha.js';
import {
  motivoFueraDeLaVida,
  revisarMezclaDeDestinos,
  type CicloDeRenta,
  type RentaDelContrato,
} from '../../../dominio/vida-de-renta.js';
import { avisosDeLotesConOtroContrato } from '../../../dominio/tierra-del-contrato.js';
import type { SolicitudDeRentaEnEspecie } from '../../dto/asignacion.dto.js';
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
  /** La unidad base del artículo elegido. */
  unidad: UnidadDeArticulo;
}

/** Lo que resulta de revisar: los avisos, el contrato como está y si la renta es la única del ciclo. */
export interface RentaRevisada {
  avisos: AvisoDeRenta[];
  contrato: ContratoDeRenta;
  unaVezPorCiclo: boolean;
}

/** Las reglas de §5.11 sobre el contrato: lo que cuenta como renta válida, su tope y los avisos que no impiden devengarla. */
export class RevisorDeRentaEnEspecie {
  constructor(private readonly dependencias: DependenciasDeRentaEnEspecie) {}

  /**
   * Toma el candado del contrato y revisa todo: que sirva, que no esté devengada, la vida del ciclo, los topes por
   * forma de renta, la mezcla de destinos y el artículo.
   * @returns los avisos que no impiden devengar, el contrato y la marca de una vez por ciclo.
   * @throws ErrorEsperado de las reglas de renta en especie.
   */
  async revisar(operador: Operador, renta: RentaPorRevisar): Promise<RentaRevisada> {
    const { solicitud, mes, ciclo, localidadId, politica } = renta;
    const { repositorio, contratos } = this.dependencias;
    await repositorio.bloquearRentasDelContrato(solicitud.contratoId);
    const parcelasDelCiclo = ciclo ? ciclo.instantanea().parcelas.map(({ parcelaId }) => parcelaId) : null;
    const contrato = await contratos.obtener(operador, solicitud.contratoId, parcelasDelCiclo ?? undefined);
    exigirContratoDeRenta(contrato, { mes, destino: { localidadId, parcelasDelCiclo } });
    await this.exigirSinDevengar({ contrato, renta });
    const rentas = await repositorio.rentasDelContrato(contrato.contratoId);
    const destino = ciclo ? await this.cicloDeRenta({ ciclo, contrato, articuloId: solicitud.articuloId }) : null;
    const conCosecha = destino?.cosechado !== undefined && destino.cosechado !== null;
    exigirCicloYUnaVezPorCiclo(contrato, { politica, rentas, cicloId: solicitud.cicloId, conCosecha });
    const avisos = [
      ...this.avisosDeVida(destino, renta),
      ...avisosDeLotesConOtroContrato(contrato, parcelasDelCiclo ?? [], mes),
      ...this.avisosDeTopes({ contrato, rentas, destino, renta }),
      ...revisarMezclaDeDestinos(contrato, { rentas, mes, cicloDestino: destino }),
      ...(await this.avisosDeArticulo({ contrato, rentas, renta })),
    ];
    const unaVezPorCiclo = destino !== null && seDevengaUnaVezPorCiclo(contrato, { politica, conCosecha });
    return { avisos, contrato, unaVezPorCiclo };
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

  private async cicloDeRenta(entrada: {
    ciclo: Ciclo;
    contrato: ContratoDeRenta;
    articuloId: string;
  }): Promise<CicloDeRenta> {
    const { contrato, articuloId } = entrada;
    const propiedades = entrada.ciclo.instantanea();
    const cosechado = await this.dependencias.cosechado.delArticulo({ cicloId: propiedades.id.valor, articuloId });
    const { fechaDeSiembra, fechaDeSiembraPlaneada, fechaDeCierre, fechaDeCosechaEsperada } = propiedades;
    return {
      cicloId: propiedades.id.valor,
      parcelas: propiedades.parcelas.map(({ parcelaId }) => parcelaId),
      desde: fechaDeSiembra ?? fechaDeSiembraPlaneada,
      hasta: fechaDeCierre ?? fechaDeCosechaEsperada,
      cierre: fechaDeCierre,
      primerCosto: await this.dependencias.auxiliar.primerCostoVigente(propiedades.id.valor),
      produccionEsperada: propiedades.produccionEsperada,
      cosechado: cosechadoEnLasParcelasDelContrato(cosechado, {
        contrato,
        parcelas: propiedades.parcelas,
        vida: { desde: fechaDeSiembra ?? fechaDeSiembraPlaneada, hasta: fechaDeCierre },
      }),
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

  /** La unidad distinta se avisa en la primera renta del contrato con ese producto, no cada mes. */
  private async avisosDeArticulo(entrada: {
    contrato: ContratoDeRenta;
    rentas: readonly RentaDelContrato[];
    renta: RentaPorRevisar;
  }): Promise<AvisoDeRenta[]> {
    const { contrato, rentas, renta } = entrada;
    const { articuloId, confirmarArticuloDistinto } = renta.solicitud;
    const ultimo = await this.dependencias.repositorio.ultimoArticuloDelContrato(contrato.contratoId);
    const distinto = revisarArticuloDeRenta(
      { politica: renta.politica, ultimo, articuloId, delContrato: contrato.articuloId },
      confirmarArticuloDistinto === true,
    );
    const yaAnotado = rentas.some((una) => una.articuloId === articuloId);
    return [...distinto, ...(yaAnotado ? [] : avisoDeUnidadDistinta(contrato, renta.unidad))];
  }
}
