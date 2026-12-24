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
import { avisosDeLaBase } from '../cierres/avisos-de-la-base.js';
import { CosechadoDelDevengo } from '../cierres/cosechado-del-devengo.js';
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
  private readonly cosechado: CosechadoDelDevengo;

  constructor(private readonly dependencias: DependenciasDeRentaEnEspecie) {
    this.cosechado = new CosechadoDelDevengo(dependencias);
  }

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
    const { destino, avisosDeCosecha } = await this.destinoDeRenta({ ciclo, contrato, renta });
    const conCosecha = destino?.cosechado !== undefined && destino.cosechado !== null;
    exigirCicloYUnaVezPorCiclo(contrato, { politica, rentas, cicloId: solicitud.cicloId, conCosecha });
    const avisos = [
      ...this.avisosDeVida(destino, renta),
      ...avisosDeLotesConOtroContrato(contrato, parcelasDelCiclo ?? [], mes),
      ...this.avisosDeTopes({ contrato, rentas, destino, renta }),
      ...revisarMezclaDeDestinos(contrato, { rentas, mes, cicloDestino: destino }),
      ...(await this.avisosDeArticulo({ contrato, rentas, renta })),
      ...avisosDeCosecha,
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

  /** El ciclo destino como lo ven las reglas (nulo en la bolsa común), con la misma cuenta de lo cosechado del cierre. */
  private async destinoDeRenta(entrada: {
    ciclo: Ciclo | null;
    contrato: ContratoDeRenta;
    renta: RentaPorRevisar;
  }): Promise<{ destino: CicloDeRenta | null; avisosDeCosecha: AvisoDeRenta[] }> {
    const { ciclo, contrato, renta } = entrada;
    if (!ciclo) return { destino: null, avisosDeCosecha: [] };
    if (contrato.formaDeRenta !== 'especie_porcentaje')
      return { destino: await this.cicloDeRenta(ciclo, null), avisosDeCosecha: [] };
    const { solicitud, politica } = renta;
    const { articuloId } = solicitud;
    const baseVigente = politica.baseDeLaCosecha;
    const base = await this.cosechado.de({ ciclo, contrato, articuloId, baseVigente });
    const { nombre: producto, unidad } = await this.dependencias.rentas.descripcionDeArticulo(articuloId);
    const avisosDeCosecha = avisosDeLaBase(contrato, { base, unidad, producto });
    return { destino: await this.cicloDeRenta(ciclo, base.total), avisosDeCosecha };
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
