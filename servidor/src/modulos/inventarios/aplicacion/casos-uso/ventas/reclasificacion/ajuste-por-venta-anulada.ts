import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { HechoQueReclasifica } from '../../../../../core/contratos/inventarios-ordenes.contratos.js';
import { revisarLineasDeAjuste } from '../../../../dominio/ajuste.js';
import { SoporteSinNumero } from '../../../../dominio/errores-de-reclasificacion.js';
import { textoOpcional } from '../../../../dominio/plan-de-documento.js';
import type { AjusteGuardado, LineaDeAjusteGuardada } from '../../../puertos/repositorio-de-ajustes.js';
import { AprobadorDeAjuste } from '../../ajustes/aprobador-de-ajuste.js';
import { CORRELATIVO_DE_AJUSTES } from '../../ajustes/dependencias-de-ajustes.js';
import type {
  DatosDeReclasificacion,
  DependenciasDeReclasificacion,
  Reemplazo,
  SalidaPorAjustar,
} from './dependencias.js';

type Merma = Extract<HechoQueReclasifica, { tipo: 'merma' }>;

/** La causa con que se declara lo perdido de un artículo. */
export const causaDelArticulo = ({ causa, causasPorArticulo = [] }: Merma, articuloId: string) =>
  causasPorArticulo.find((propia) => propia.articuloId === articuloId)?.causa ?? causa;

/** Una línea por cada movimiento de la salida, sin juntar: artículo, lote y cantidad que se acaba de quitar. */
function lineasDe(salida: SalidaPorAjustar, hecho: Merma): LineaDeAjusteGuardada[] {
  const escritas = revisarLineasDeAjuste(
    salida.renglones.map((renglon) => ({
      articuloId: renglon.articuloId,
      loteId: renglon.loteId,
      cantidad: -renglon.porDevolver,
      causa: causaDelArticulo(hecho, renglon.articuloId),
      movimientoDeOrigenId: null,
      soporteNumero: hecho.soporteNumero,
      costoManual: null,
      observacion: null,
    })),
  );
  const soporteArchivoId = hecho.soporteArchivoId;
  return escritas.map(({ costoManual, ...linea }, indice) => ({
    ...linea,
    id: randomUUID(),
    orden: indice + 1,
    soporteFecha: null,
    soporteArchivoId,
    conSoporte: soporteArchivoId ? true : undefined,
    costoTotal: costoManual,
    requiereFactura: false,
  }));
}

export interface PedidoDeAjuste {
  datos: DatosDeReclasificacion;
  salida: SalidaPorAjustar;
  numero: number;
}

/** El ajuste de faltante de una merma por venta anulada: nace aprobado por quien autorizó, nunca espera (S-01). */
export class AjustePorVentaAnulada {
  private readonly aprobador: AprobadorDeAjuste;

  constructor(private readonly dependencias: DependenciasDeReclasificacion) {
    this.aprobador = new AprobadorDeAjuste(dependencias);
  }

  /**
   * Reclama el archivo del acta (lo subió quien anula, no quien autoriza) y toma los números, antes de bloquear los
   * artículos (el orden de `RegistrarAjuste`).
   * @throws SoporteSinNumero, SoporteNoValido
   */
  async reservar(operador: Operador, datos: DatosDeReclasificacion, hecho: Merma): Promise<number[]> {
    const { archivos, correlativos } = this.dependencias;
    if (hecho.soporteArchivoId) {
      if (!textoOpcional(hecho.soporteNumero, 'Número del soporte', 60)) throw new SoporteSinNumero();
      await archivos.reclamar(hecho.soporteArchivoId, operador.usuarioId);
    }
    const numeros: number[] = [];
    for (const _origen of datos.origenes) {
      numeros.push((await correlativos.siguiente(CORRELATIVO_DE_AJUSTES, datos.fecha)).numero);
    }
    return numeros;
  }

  async registrar(operador: Operador, { datos, salida, numero }: PedidoDeAjuste, hecho: Merma) {
    const ajuste = this.ajusteNuevo(operador, { datos, salida, numero }, hecho);
    await this.dependencias.ajustes.agregar(ajuste);
    const orden = {
      aprobadoPor: datos.autorizadoPor,
      origen: { modulo: datos.modulo, documentoId: salida.origenId },
      documentoRelacionadoId: salida.documento.id,
      referencia: datos.referencia,
    };
    const { eventos, avisos } = await this.aprobador.aprobar(operador, ajuste, { orden });
    const documentoId = (await this.dependencias.ajustes.documentoDelAjuste(ajuste.id))!;
    const reemplazo: Reemplazo = {
      documento: (await this.dependencias.documentos.buscar(documentoId))!,
      ajuste: { id: ajuste.id, numero },
      avisos,
    };
    return { reemplazo, eventos };
  }

  private ajusteNuevo(operador: Operador, { datos, salida, numero }: PedidoDeAjuste, hecho: Merma): AjusteGuardado {
    const observaciones = datos.observaciones ?? `${datos.referencia} anulada: ${datos.motivo}`;
    return {
      id: randomUUID(),
      numero,
      fecha: datos.fecha,
      bodegaId: salida.documento.bodegaId!,
      origen: 'venta_anulada',
      conteoId: null,
      estado: 'aprobado',
      creadoPor: operador.usuarioId,
      observaciones: textoOpcional(observaciones, 'Observaciones', 500),
      lineas: lineasDe(salida, hecho),
      aprobacion: { usuarioId: datos.autorizadoPor, ahora: new Date() },
    };
  }
}
