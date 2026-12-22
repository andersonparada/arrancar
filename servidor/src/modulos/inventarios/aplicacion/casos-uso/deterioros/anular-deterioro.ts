import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavosEnteros } from '../../../dominio/decimales.js';
import { estimacionTras, exigirEstimacionValida } from '../../../dominio/deterioro.js';
import { DocumentoYaAnulado } from '../../../dominio/errores-de-kardex.js';
import { DeterioroAnulado } from '../../../dominio/eventos.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import type { DeterioroDto, SolicitudDeAnulacionDeDeterioro } from '../../dto/deterioro.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { DeterioroGuardado } from '../../puertos/repositorio-de-deterioros.js';
import {
  buscarDeterioro,
  exigirFechaDeDeterioro,
  exigirSinVigentesPosteriores,
  exigirVisionCompleta,
  RECURSO_DE_DETERIOROS,
  type DependenciasDeDeterioros,
} from './dependencias-de-deterioros.js';

const MAXIMO_DEL_MOTIVO = 300;

export class AnularDeterioro {
  constructor(private readonly dependencias: DependenciasDeDeterioros) {}

  /**
   * Anula un deterioro o una reversión de un mes abierto, con su motivo. La estimación que queda del artículo debe seguir
   * entre 0 y su valor en el kardex a esa fecha. Deja la auditoría con el registro anterior y publica `deterioro_anulado`.
   * @throws DeterioroSinVisionCompleta si no ve todas las bodegas y los costos.
   * @throws DeterioroPosteriorVigente si el artículo tiene deterioros vigentes en una fecha posterior.
   * @throws RecursoNoEncontrado si no existe.
   * @throws DocumentoYaAnulado, DocumentoInvalido (falta el motivo), MesCerrado.
   * @throws DeterioroMayorQueElValor, ReversionMayorQueLaEstimacion si anular dejaría la estimación fuera de sus límites.
   */
  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeAnulacionDeDeterioro,
    vista: VistaDelKardex,
  ): Promise<DeterioroDto> {
    exigirVisionCompleta(vista);
    const motivo = textoObligatorio(solicitud.motivo, 'Motivo', MAXIMO_DEL_MOTIVO);
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { evento, dto } = await this.anular(operador, solicitud.deterioroId, motivo);
      await publicadorEventos.publicar([evento]);
      return dto;
    });
  }

  private async anular(operador: Operador, deterioroId: string, motivo: string) {
    const { deterioros, consultas, auditoria } = this.dependencias;
    const deterioro = await buscarDeterioro(this.dependencias, deterioroId, 'exclusivo');
    if (deterioro.estado === 'anulado') throw new DocumentoYaAnulado();
    await exigirFechaDeDeterioro(this.dependencias, operador, deterioro.fecha);
    await deterioros.bloquearElArticulo(deterioro.articuloId);
    await exigirSinVigentesPosteriores(this.dependencias, deterioro.articuloId, deterioro.fecha);
    const estimacion = await this.exigirEstimacionTrasAnular(deterioro);
    const anterior = await consultas.obtener(deterioro.id);
    await deterioros.anular(deterioro.id, { usuarioId: operador.usuarioId, ahora: new Date(), motivo });
    await auditoria.registrar({
      recurso: RECURSO_DE_DETERIOROS,
      registroId: deterioro.id,
      accion: 'anular',
      anterior,
      motivo,
    });
    const dto = { ...(await consultas.obtener(deterioro.id)), estimacionVigente: deCentavosEnteros(estimacion) };
    const { tipoDeInventario } = (await deterioros.articulo(deterioro.articuloId))!;
    return { evento: eventoDeAnulacion(operador.empresaId, deterioro, tipoDeInventario), dto };
  }

  /** Anular un deterioro resta de la estimación y anular una reversión suma: el resultado debe seguir siendo válido. */
  private async exigirEstimacionTrasAnular(deterioro: DeterioroGuardado): Promise<bigint> {
    const { deterioros } = this.dependencias;
    const vigente = await deterioros.estimacionVigente(deterioro.articuloId, deterioro.fecha);
    const inversa = deterioro.clase === 'deterioro' ? 'reversion' : 'deterioro';
    const resultante = estimacionTras(inversa, deterioro.montoCentavos, vigente);
    const { valorCentavos } = await deterioros.saldoDelKardexAl(deterioro.articuloId, deterioro.fecha);
    exigirEstimacionValida({ resultante, valorDelKardexCentavos: valorCentavos, estimacionVigenteCentavos: vigente });
    return resultante;
  }
}

function eventoDeAnulacion(
  empresaId: string,
  deterioro: DeterioroGuardado,
  tipoDeInventario: string,
): DeterioroAnulado {
  return new DeterioroAnulado({
    empresaId,
    deterioroId: deterioro.id,
    numero: deterioro.numero,
    fecha: deterioro.fecha,
    articuloId: deterioro.articuloId,
    montoCentavos: Number(deterioro.montoCentavos),
    noDeducible: true,
    clase: deterioro.clase,
    tipoDeInventario,
  });
}
