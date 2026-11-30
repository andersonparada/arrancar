import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { InicioInvalido } from '../../../dominio/errores.js';
import type { ArmarAperturas } from './armar-aperturas.js';
import type { DependenciasDeApertura } from './dependencias-de-apertura.js';
import { inicioDesfasadoDeLaCarga } from './revisar-cierre-de-carga.js';

/**
 * Atiende `empresas.carga_por_cerrar` (dentro de la transacción del cierre): si la contabilidad ya empezó y aún no tiene
 * sus aperturas armadas, las arma con los saldos iniciales que acaban de cerrarse. Sin inicio no hace nada. Un error
 * (falta un enlace, el mes está cerrado) deshace el cierre de la carga.
 */
export class ArmarAperturasAlCerrarLaCarga {
  constructor(
    private readonly dependencias: Pick<DependenciasDeApertura, 'unidadDeTrabajo' | 'inicios'>,
    private readonly armar: Pick<ArmarAperturas, 'ejecutar'>,
  ) {}

  /** @throws InicioInvalido si la contabilidad empieza «desde la carga» en otra fecha, y los errores de `ArmarAperturas`. */
  ejecutar(operador: Operador, carga: { fechaDeInicio: string }): Promise<void> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inicio = await inicios.obtener('exclusivo');
      if (!inicio || inicio.tieneLaAperturaArmada) return;
      if (inicioDesfasadoDeLaCarga(inicio, carga.fechaDeInicio)) {
        throw new InicioInvalido(
          `La contabilidad empieza el ${inicio.fecha} pero la carga inicial, el ${carga.fechaDeInicio}: corrija el inicio de la contabilidad.`,
        );
      }
      await this.armar.ejecutar(operador, inicio);
    });
  }
}
