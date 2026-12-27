import { LoteDeOtroManejo } from '../../../dominio/errores-de-movimientos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ParcelaDeOtraLocalidad, ParcelaInactiva } from '../../../dominio/errores-de-animales.js';
import { TrasladoInvalido } from '../../../dominio/errores-de-traslados.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { Lote } from '../../../dominio/lote.js';
import {
  exigirFechaCompatibleConLosLotes,
  exigirQueCambienDePotrero,
  exigirQuePuedanMoverse,
  type AnimalParaMover,
} from '../../../dominio/movimiento-de-animales.js';
import { exigirPotrero } from '../../../dominio/potrero-obligatorio.js';
import { claseDeTraslado, type ClaseDeTraslado } from '../../../dominio/traslado.js';
import type { AvisoDeTraslado, SolicitudDeTraslado } from '../../dto/traslado.dto.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import type { DependenciasDeTraslados } from './dependencias-de-traslados.js';

/** Lo que sale de revisar un traslado: quiénes se mueven, de dónde y lo que conviene avisar. */
export interface TrasladoPreparado {
  animales: AnimalParaMover[];
  /** El lote que viaja completo (solo si se traslada un lote). */
  lote: Lote | null;
  origenId: string;
  clase: ClaseDeTraslado;
  avisos: AvisoDeTraslado[];
}

type Necesarias = Pick<
  DependenciasDeTraslados,
  'reloj' | 'movimientos' | 'lotes' | 'localidades' | 'parcelas' | 'configuracion'
>;

/**
 * Revisa lo que llega del cliente contra lo que el operador puede ver: los animales (o el lote), la finca y el
 * potrero de destino se leen por su repositorio (existan o no en otra finca, el error es el mismo). Corre dentro de la
 * unidad de trabajo del traslado.
 */
export class PrepararTraslado {
  constructor(private readonly dependencias: Necesarias) {}

  async ejecutar(operador: Operador, solicitud: SolicitudDeTraslado): Promise<TrasladoPreparado> {
    const { reloj, localidades } = this.dependencias;
    exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha del traslado');
    const { animales, lote } = await this.quienesSeMueven(solicitud);
    const origenId = exigirQuePuedanMoverse(animales, solicitud.fecha);
    await localidades.exigir(solicitud.localidadDeDestinoId);
    const clase = claseDeTraslado(origenId, solicitud.localidadDeDestinoId);
    if (clase === 'entre_fincas')
      exigirFechaCompatibleConLosLotes(animales, {
        fecha: solicitud.fecha,
        inicioDelLote: lote?.instantanea().fechaDeInicio ?? null,
      });
    const delPotrero = await this.avisosDelPotrero(operador, { solicitud, clase, animales });
    const avisos = [...delPotrero, ...avisosDeLaSalida({ solicitud, clase, animales })];
    return { animales, lote, origenId, clase, avisos };
  }

  /** Un lote completo o animales sueltos, no los dos ni ninguno. */
  private async quienesSeMueven(solicitud: SolicitudDeTraslado) {
    const { movimientos, lotes } = this.dependencias;
    if ((solicitud.animalIds === null) === (solicitud.loteId === null))
      throw new TrasladoInvalido('Elija los animales o el lote que se traslada, no los dos ni ninguno.');
    if (solicitud.loteId !== null) {
      const lote = await loteExistente(lotes, solicitud.loteId);
      lote.exigirAbierto();
      // El traslado de un lote por cabezas todavía no existe: sus movimientos quedarían en la finca de origen.
      if (lote.instantanea().manejo === 'por_cabezas')
        throw new LoteDeOtroManejo('Los lotes por cabezas todavía no se trasladan de finca.');
      return { animales: await movimientos.animalesDelLote(solicitud.loteId), lote };
    }
    const pedidos = [...new Set(solicitud.animalIds)];
    const animales = await movimientos.animales(pedidos);
    if (animales.length !== pedidos.length) throw new RecursoNoEncontrado('Uno de los animales');
    return { animales, lote: null };
  }

  /**
   * El potrero debe ser de la finca de destino y estar activo; si no es de pastoreo, solo se avisa. Sin potrero,
   * solo pasa si la empresa no lo pide.
   */
  private async avisosDelPotrero(
    operador: Operador,
    datos: { solicitud: SolicitudDeTraslado; clase: ClaseDeTraslado; animales: AnimalParaMover[] },
  ): Promise<AvisoDeTraslado[]> {
    const { solicitud, clase, animales } = datos;
    const { parcelaDeDestinoId } = solicitud;
    if (parcelaDeDestinoId === null) {
      const obligatorio = await this.dependencias.configuracion.potreroObligatorio(operador);
      exigirPotrero(null, obligatorio, 'parcelaDeDestinoId');
      return [];
    }
    const potrero = await this.dependencias.parcelas.potreroEnFecha(operador, parcelaDeDestinoId, solicitud.fecha);
    if (potrero.localidadId !== solicitud.localidadDeDestinoId)
      throw new ParcelaDeOtraLocalidad('El potrero elegido es de otra finca que el destino.');
    if (!potrero.activa) throw new ParcelaInactiva('El potrero elegido está inactivo.');
    if (clase === 'interno') exigirQueCambienDePotrero(animales, parcelaDeDestinoId);
    if (potrero.uso === 'pastoreo') return [];
    const mensaje = `El potrero «${potrero.nombre}» no está dedicado al pastoreo en esa fecha. Si solo entran a comer rastrojo, puede seguir.`;
    return [{ codigo: 'potrero_sin_pastoreo', mensaje }];
  }
}

/** Lo que conviene saber al salir de la finca: sin guía de movilización, y los animales sueltos que dejan su lote. */
function avisosDeLaSalida(datos: {
  solicitud: SolicitudDeTraslado;
  clase: ClaseDeTraslado;
  animales: AnimalParaMover[];
}): AvisoDeTraslado[] {
  const { solicitud, clase, animales } = datos;
  if (clase !== 'entre_fincas') return [];
  const avisos: AvisoDeTraslado[] = [];
  if (solicitud.guiaDeMovilizacion === null)
    avisos.push({
      codigo: 'guia_de_movilizacion_faltante',
      mensaje: 'El traslado sale de la finca sin guía de movilización: regístrela cuando la tenga.',
    });
  if (solicitud.loteId === null && animales.some((animal) => animal.loteId !== null))
    avisos.push({
      codigo: 'animales_salieron_del_lote',
      mensaje: 'Los animales que estaban en un lote salieron de él al cambiar de finca.',
    });
  return avisos;
}
