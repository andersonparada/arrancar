import type { Partida } from '../../../dominio/partida.js';
import { compraDeLaClasificacion, EVENTOS_DE_CLASIFICACION } from '../../../dominio/hechos/movimientos-de-la-linea.js';
import type { EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import type { RegistradaTarde } from '../../puertos/puertos-de-apertura.js';
import type { DependenciasDeApertura } from './dependencias-de-apertura.js';

/** El alta de una compra o nota en el libro: si quedó antes del inicio, la apertura la trae como esté al armar. */
const ALTA_DE_LA_COMPRA = 'libro-de-compras.documento_registrado';

interface Asentada {
  partida: Partida;
  evento: EventoParaRegla;
  compra: { documentoId: string; enPuente: boolean } | null;
}

/** Si el evento es de los que sacan costo de una línea de la puente o lo devuelven. */
export const esClasificacion = (nombre: string): boolean =>
  (EVENTOS_DE_CLASIFICACION as readonly string[]).includes(nombre);

/**
 * Lo que un rearme de la apertura hace con las salidas de la puente de compras de activos (CT-ORI-g): se decide por
 * partida, según dónde quedó el alta de su compra, sea cual sea su fecha.
 */
export class ClasificacionesDeCompras {
  constructor(private readonly dependencias: Pick<DependenciasDeApertura, 'apertura' | 'pendientes'>) {}

  /** Las registradas tarde que no son la clasificación de una compra: esas las decide `porAnular`. */
  async sinLasClasificaciones(tardias: readonly RegistradaTarde[]): Promise<RegistradaTarde[]> {
    const asentadas = await this.conSuCompra(tardias.map(({ partida }) => partida));
    const deCompras = new Set(asentadas.filter(({ compra }) => compra).map(({ partida }) => partida));
    return tardias.filter(({ partida }) => !deCompras.has(partida));
  }

  /**
   * Las partidas de clasificación cuya compra está, o acaba de quedar, antes del inicio. De una nota sin marca salen
   * todas las del hecho, para volver a asentarlas.
   */
  async porAnular(): Promise<Partida[]> {
    const todas = await this.conSuCompra(await this.dependencias.apertura.clasificacionesDeCompras());
    const porAnular: Asentada[] = [];
    for (const asentada of todas) {
      if (asentada.compra && (await this.quedoAntesDelInicio(asentada.compra.documentoId))) porAnular.push(asentada);
    }
    const delHechoEntero = new Set(porAnular.filter(({ compra }) => !compra!.enPuente).map(({ evento }) => evento.id));
    return todas
      .filter((una) => porAnular.includes(una) || delHechoEntero.has(una.evento.id))
      .map(({ partida }) => partida);
  }

  private async conSuCompra(partidas: Partida[]): Promise<Asentada[]> {
    const ids = partidas.flatMap((partida) => partida.instantanea().hechoEventoId ?? []);
    const eventos = new Map((await this.dependencias.pendientes.porIds(ids)).map((evento) => [evento.id, evento]));
    return partidas.flatMap((partida) => {
      const { hechoEventoId, origenModulo, origenDocumentoId } = partida.instantanea();
      const evento = eventos.get(hechoEventoId ?? '');
      if (!evento || !esClasificacion(evento.nombre)) return [];
      const origen = { modulo: origenModulo, documentoId: origenDocumentoId };
      return [{ partida, evento, compra: compraDeLaClasificacion(evento, origen) }];
    });
  }

  private async quedoAntesDelInicio(documentoId: string): Promise<boolean> {
    const dato = { llave: 'documentoId', valor: documentoId };
    const altas = await this.dependencias.pendientes.conDato([ALTA_DE_LA_COMPRA], dato);
    return altas.some(({ estado }) => estado === 'anterior_al_inicio');
  }
}
