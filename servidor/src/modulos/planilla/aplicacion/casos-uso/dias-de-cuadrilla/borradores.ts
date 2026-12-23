import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type * as dto from '../../dto/dia-de-cuadrilla.dto.js';
import type { LlaveDeBorrador } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { cuadrillaDelDia } from './revisar-el-dia.js';

const llaveDe = (
  { empresaId, usuarioId }: Operador,
  { cuadrillaId, localidadId, fecha }: dto.ConsultaDeLaPantalla,
): LlaveDeBorrador => ({ empresaId, usuarioId, cuadrillaId, localidadId, fecha });

export class GuardarBorradorDelDia {
  constructor(private readonly dependencias: DependenciasDeDias) {}

  /**
   * Guarda lo que el usuario lleva escrito de un día, para no perderlo si se cierra la pantalla. No es un registro: no
   * paga nada ni queda en la auditoría.
   * @throws RecursoNoEncontrado, JornadaEnFechaFutura, FechaFueraDeLaCuadrilla…
   */
  ejecutar(operador: Operador, solicitud: dto.SolicitudDeBorrador): Promise<{ guardadoEn: string }> {
    const { unidadDeTrabajo, borradores } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await cuadrillaDelDia(this.dependencias, operador, solicitud);
      const { contenido, versionBase } = solicitud;
      const guardadoEn = await borradores.guardar(llaveDe(operador, solicitud), { contenido, versionBase });
      return { guardadoEn: guardadoEn.toISOString() };
    });
  }
}

export class DescartarBorradorDelDia {
  constructor(private readonly dependencias: DependenciasDeDias) {}

  /** «Empezar de nuevo»: borra el borrador propio de ese día, si lo hay. */
  ejecutar(operador: Operador, consulta: dto.ConsultaDeLaPantalla): Promise<void> {
    const { unidadDeTrabajo, borradores } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => borradores.descartar(llaveDe(operador, consulta)));
  }
}
