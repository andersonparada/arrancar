import { aCentavosEnteros } from '../../../dominio/decimales.js';
import { revisarLineasDeAjuste, type LineaDeAjusteEscrita } from '../../../dominio/ajuste.js';
import { exigirCorreccionValida } from '../../../dominio/correccion-de-salida.js';
import type { LineaDeAjusteSolicitada } from '../../dto/ajuste.dto.js';
import type { RenglonSolicitado } from '../../dto/documento.dto.js';
import { periodoDe } from '../../kardex/registrador-de-documento.js';
import { ResolutorDeRenglones, type RenglonesResueltos } from '../../kardex/resolutor-de-renglones.js';
import type { DependenciasDeAjustes } from './dependencias-de-ajustes.js';

const esNegativa = (cantidad: string): boolean => cantidad.trim().startsWith('-');

/** La cantidad escrita sin su signo: la conversión de unidades trabaja con cantidades positivas. */
const sinSigno = (cantidad: string): string => cantidad.trim().replace(/^-/, '');

function renglonDe(linea: LineaDeAjusteSolicitada): RenglonSolicitado {
  const { articuloId, loteId, unidadId } = linea;
  return { articuloId, loteId, unidadId, cantidad: sinSigno(linea.cantidad), costoTotal: null };
}

function escritaDe(solicitada: LineaDeAjusteSolicitada, cantidadEnBase: bigint, loteId: string | null) {
  const costo = solicitada.costoTotal?.trim();
  return {
    articuloId: solicitada.articuloId,
    loteId,
    cantidad: esNegativa(solicitada.cantidad) ? -cantidadEnBase : cantidadEnBase,
    causa: solicitada.causa,
    movimientoDeOrigenId: solicitada.movimientoDeOrigenId,
    soporteNumero: solicitada.soporteNumero,
    soporteFecha: solicitada.soporteFecha ?? null,
    costoManual: costo ? aCentavosEnteros(costo) : null,
    observacion: solicitada.observacion,
  } satisfies LineaDeAjusteEscrita;
}

export interface LineasResueltas {
  lineas: LineaDeAjusteEscrita[];
  resueltos: RenglonesResueltos;
}

/** Pasa las líneas de la solicitud a la unidad base, las revisa y comprueba las salidas que corrigen los errores de registro. */
export class ResolutorDeLineasDeAjuste {
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /**
   * @throws AjusteInvalido, RecursoNoEncontrado, ElementoInactivo, LoteObligatorio, UnidadSinConversion.
   * @throws ErrorDeRegistroSinSalida, ErrorDeRegistroDeObra, ErrorDeRegistroEnMesAbierto, ErrorDeRegistroMayorQueLaSalida.
   */
  async resolver(solicitadas: readonly LineaDeAjusteSolicitada[], bodegaId: string): Promise<LineasResueltas> {
    const resueltos = await this.resolutor.resolver(solicitadas.map(renglonDe));
    const escritas = solicitadas.map((s, i) =>
      escritaDe(s, resueltos.renglones[i]!.cantidad, resueltos.renglones[i]!.loteId),
    );
    const lineas = revisarLineasDeAjuste(escritas);
    await this.revisarCorrecciones(lineas, bodegaId);
    return { lineas, resueltos };
  }

  /** Cada error de registro corrige una salida real; varias líneas sobre la misma salida suman contra lo que ella permite. */
  async revisarCorrecciones(lineas: readonly LineaDeAjusteEscrita[], bodegaId: string): Promise<void> {
    const { correcciones, cierres } = this.dependencias;
    const acumulado = new Map<string, bigint>();
    for (const linea of lineas.filter((l) => l.movimientoDeOrigenId)) {
      const origenId = linea.movimientoDeOrigenId!;
      const salida = await correcciones.salida(origenId);
      const pedida = (acumulado.get(origenId) ?? 0n) + linea.cantidad;
      acumulado.set(origenId, pedida);
      const salidaEnMesCerrado = salida ? await cierres.estaCerrado(periodoDe(salida.fecha)) : false;
      const base = { articuloId: linea.articuloId, loteId: linea.loteId, bodegaId };
      exigirCorreccionValida({ salida, pedida: { ...base, cantidad: pedida }, salidaEnMesCerrado });
    }
  }
}
