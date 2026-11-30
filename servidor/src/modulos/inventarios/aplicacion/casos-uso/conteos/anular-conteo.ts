import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirEnCurso } from '../../../dominio/conteo.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import type { ConteoDto, SolicitudDeAnulacionDeConteo } from '../../dto/conteo.dto.js';
import { buscarConteo, RECURSO_DE_CONTEOS, type DependenciasDeConteos } from './dependencias-de-conteos.js';

const MAXIMO_DEL_MOTIVO = 300;

export class AnularConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Anula un conteo en curso, con su motivo (§6.10): la bodega vuelve a admitir movimientos y no nace ningún ajuste. Deja
   * la auditoría con lo que se había contado. Uno ya cerrado no se anula: sus diferencias van en un ajuste que se rechaza.
   * @throws RecursoNoEncontrado si no existe o el usuario no ve su bodega.
   * @throws ConteoNoEnCurso, DocumentoInvalido (falta el motivo).
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeAnulacionDeConteo): Promise<ConteoDto> {
    const { unidadDeTrabajo, conteos, auditoria, consultasDeConteos } = this.dependencias;
    const motivo = textoObligatorio(solicitud.motivo, 'Motivo', MAXIMO_DEL_MOTIVO);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await buscarConteo(this.dependencias, solicitud.conteoId, 'exclusivo');
      exigirEnCurso(conteo.estado);
      const anterior = await consultasDeConteos.obtener(conteo.id);
      await conteos.anular(conteo.id, { usuarioId: operador.usuarioId, ahora: new Date(), motivo });
      await auditoria.registrar({
        recurso: RECURSO_DE_CONTEOS,
        registroId: conteo.id,
        accion: 'anular',
        anterior,
        motivo,
      });
      return consultasDeConteos.obtener(conteo.id);
    });
  }
}
