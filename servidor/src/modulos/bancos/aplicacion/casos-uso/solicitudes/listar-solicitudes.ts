import type { AvisoDeBancos } from '../../../../core/contratos/bancos.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { avisoDeAprobadoresInsuficientes, avisoDeReferenciasPendientes } from '../../../textos-de-aprobaciones.js';
import { accionesDeSolicitud } from '../../acciones-de-solicitud.js';
import type {
  FiltroDeSolicitudes,
  PaginaDeSolicitudesDto,
  SolicitudDetalladaDto,
} from '../../dto/solicitud-detallada.dto.js';
import type { ConsultasDeAprobadores } from '../../puertos/consultas-de-aprobadores.js';
import type { PoliticaDeAprobaciones } from '../../puertos/politica-de-aprobaciones.js';
import type { ConsultasDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import type { Quien } from './ficha-de-solicitud.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeSolicitudes;
  politica: Pick<PoliticaDeAprobaciones, 'diasSinReferencia'>;
  aprobadores: ConsultasDeAprobadores;
}

export const SOLICITUDES_POR_PAGINA = 50;

/**
 * La bandeja de solicitudes: las más recientes primero, con lo que quien la mira puede hacer con cada una y el aviso de
 * las notas y transferencias aprobadas que siguen sin la referencia del banco.
 */
export class ListarSolicitudes {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(quien: Quien, filtro: FiltroDeSolicitudes & { pagina?: number }): Promise<PaginaDeSolicitudesDto> {
    const { operador, puede } = quien;
    const { unidadDeTrabajo, consultas } = this.dependencias;
    const { pagina = 1, ...criterios } = filtro;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { solicitudes, total } = await consultas.listar(
        { ...criterios, usuarioId: operador.usuarioId },
        { numero: pagina, porPagina: SOLICITUDES_POR_PAGINA },
      );
      return {
        solicitudes: solicitudes.map((s) => ({ ...s, ...accionesDeSolicitud(s, operador, puede) })),
        total,
        pagina,
        porPagina: SOLICITUDES_POR_PAGINA,
        avisos: [...(await this.avisos(operador)), ...(await this.avisosDeAprobadores(operador, solicitudes))],
      };
    });
  }

  private async avisos(operador: Operador): Promise<AvisoDeBancos[]> {
    const dias = await this.dependencias.politica.diasSinReferencia(operador);
    const cantidad = await this.dependencias.consultas.contarSinReferencia(dias);
    if (cantidad === 0) return [];
    return [{ codigo: 'referencias_pendientes', mensaje: avisoDeReferenciasPendientes(cantidad, dias) }];
  }

  /** A-9 en la bandeja: cada pendiente que pide más aprobadores de los que hay, sin contar a quien la pidió. */
  private async avisosDeAprobadores(
    operador: Operador,
    solicitudes: SolicitudDetalladaDto[],
  ): Promise<AvisoDeBancos[]> {
    const disponiblesPorSolicitante = new Map<string, number>();
    const avisos: AvisoDeBancos[] = [];
    for (const s of solicitudes.filter((x) => x.estado === 'solicitada')) {
      if (!disponiblesPorSolicitante.has(s.solicitadaPor)) {
        const cuenta = await this.dependencias.aprobadores.contarQuePuedenAprobar({
          ...operador,
          usuarioId: s.solicitadaPor,
        });
        disponiblesPorSolicitante.set(s.solicitadaPor, cuenta);
      }
      const disponibles = disponiblesPorSolicitante.get(s.solicitadaPor) ?? 0;
      if (disponibles >= s.aprobacionesRequeridas) continue;
      const mensaje = avisoDeAprobadoresInsuficientes(s.aprobacionesRequeridas, disponibles);
      avisos.push({ codigo: 'aprobadores_insuficientes', mensaje: `Solicitud ${s.numero}: ${mensaje}` });
    }
    return avisos;
  }
}
