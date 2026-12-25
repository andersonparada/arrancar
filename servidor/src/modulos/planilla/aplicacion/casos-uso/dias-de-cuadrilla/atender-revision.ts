import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { revisionYaAtendida } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type { RespuestaDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import { abrirParaLaOficina } from './cambio-de-la-oficina.js';
import type { DependenciasDeAtencion } from './dependencias-de-dias.js';
import { pagarAparte, type PagoAparte, type PagoHecho } from './pago-aparte.js';
import { pagarConRecargo } from './pago-con-recargo.js';
import { pagarComoExtra, type PorPagar } from './pago-de-la-revision.js';

export type SolicitudDeAtencion = { revisionId: string; motivo: string } & (
  | { atencion: 'pagada_como_extra' }
  | { atencion: 'pagada_aparte'; pago: PagoAparte }
  /** `horas` como texto decimal; nulas, las de su jornada según lo anotado. */
  | { atencion: 'pagada_con_recargo'; horas: string | null }
);

export class AtenderRevisionDelDia {
  constructor(private readonly dependencias: DependenciasDeAtencion) {}

  /**
   * Atiende algo que quedó por revisar y crea (o señala) lo que lo paga, todo en una transacción. Quien atiende queda como
   * interviniente de la planilla que lo pague y el día sube de versión.
   * @throws RecursoNoEncontrado, DiaNoSePuedeGuardar, ConceptoNoSirveParaLaNovedad
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeAtencion): Promise<RespuestaDeDia> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const diaId = await this.dependencias.atencion.diaDeLaRevision(solicitud.revisionId);
      if (!diaId) throw new RecursoNoEncontrado('La revisión');
      const dia = await abrirParaLaOficina(this.dependencias, operador, {
        diaId,
        asistenciaId: ({ detalle }) => detalle.revisiones.find((r) => r.id === solicitud.revisionId)?.asistenciaId,
      });
      const revision = dia.leido.detalle.revisiones.find((r) => r.id === solicitud.revisionId)!;
      if (revision.estado !== 'pendiente') throw revisionYaAtendida();
      const { avisos, ...pagado } = await this.pagar(operador, solicitud, { revision, dia });
      await this.dependencias.atencion.atender(revision.id, {
        atencion: solicitud.atencion,
        motivo: solicitud.motivo,
        usuarioId: operador.usuarioId,
        ...pagado,
      });
      await this.dependencias.estimados.ejecutar(operador, [revision.asistenciaId]);
      const respuesta = await dia.cerrar(solicitud.motivo);
      return { ...respuesta, avisos: [...avisos, ...respuesta.avisos] };
    });
  }

  private async pagar(operador: Operador, solicitud: SolicitudDeAtencion, porPagar: PorPagar): Promise<PagoHecho> {
    if (solicitud.atencion === 'pagada_como_extra') {
      const novedadId = await pagarComoExtra(this.dependencias, operador, porPagar);
      return { novedadId, bajoLoDeLey: false, avisos: [] };
    }
    if (solicitud.atencion === 'pagada_con_recargo') {
      return pagarConRecargo(this.dependencias, operador, { ...porPagar, horas: solicitud.horas });
    }
    return pagarAparte(this.dependencias, operador, { ...porPagar, pago: solicitud.pago });
  }
}
