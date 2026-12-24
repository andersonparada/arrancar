import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AperturasYaArmadas, CargaInicialAbierta } from '../../../dominio/errores.js';
import type { InicioDto } from '../../dto/inicio.dto.js';
import { exigirMotivoParaArmar } from '../apertura/exigir-motivo-para-armar.js';
import { exigirInicioSegunLaCarga } from '../apertura/inicio-segun-la-carga.js';
import { inicioADto, type DependenciasDeInicio } from './dependencias-de-inicio.js';

/**
 * Arma las aperturas de los módulos de una contabilidad ya iniciada (`inicio.editar`). Hace falta cuando el inicio se
 * guardó antes de enlazar la puente y los demás roles (las cuentas y los enlaces solo existen después de iniciar) o
 * cuando se canceló la apertura y hay que volver a armarla. Con la carga inicial abierta no hay saldos que armar: al
 * cerrarla se arman solas.
 */
export class ArmarAperturasDelInicio {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeInicio,
      'unidadDeTrabajo' | 'repositorio' | 'cargaInicial' | 'aperturas' | 'resueltas' | 'auditoria'
    >,
  ) {}

  /**
   * @throws RecursoNoEncontrado si la contabilidad aún no se inició, CargaInicialAbierta si la carga sigue abierta,
   * AperturasYaArmadas si ya estaban armadas, InicioInvalido si la fecha del inicio ya no corresponde a la de la carga,
   * AperturaSinEnlace si aún falta un enlace, MotivoParaArmarRequerido y los errores de `ArmarAperturas`.
   */
  ejecutar(operador: Operador, motivo?: string | null): Promise<InicioDto> {
    const { unidadDeTrabajo, repositorio, cargaInicial, aperturas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inicio = await repositorio.obtener('exclusivo');
      if (!inicio) throw new RecursoNoEncontrado('El inicio de la contabilidad');
      const { cerrada, fechaDeInicio } = await cargaInicial.obtener(operador);
      if (!cerrada || !fechaDeInicio) throw new CargaInicialAbierta();
      if (inicio.tieneLaAperturaArmada) throw new AperturasYaArmadas();
      exigirInicioSegunLaCarga(inicio, fechaDeInicio);
      await exigirMotivoParaArmar(this.dependencias, { inicio, motivo });
      await aperturas.armar.ejecutar(operador, inicio);
      return inicioADto(inicio);
    });
  }
}
