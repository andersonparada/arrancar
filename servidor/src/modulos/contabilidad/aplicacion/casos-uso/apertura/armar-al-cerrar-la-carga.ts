import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ArmarAperturas } from './armar-aperturas.js';
import type { DependenciasDeApertura } from './dependencias-de-apertura.js';
import { exigirInicioSegunLaCarga } from './inicio-segun-la-carga.js';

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

  /** @throws InicioInvalido si la fecha del inicio no corresponde a la de la carga, y los errores de `ArmarAperturas`. */
  ejecutar(operador: Operador, carga: { fechaDeInicio: string }): Promise<void> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inicio = await inicios.obtener('exclusivo');
      if (!inicio || inicio.tieneLaAperturaArmada) return;
      exigirInicioSegunLaCarga(inicio, carga.fechaDeInicio);
      await this.armar.ejecutar(operador, inicio);
    });
  }
}
