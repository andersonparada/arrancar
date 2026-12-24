import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { EvaluadorDeAprobacion } from '../../../dominio/aprobaciones/evaluador-de-aprobacion.js';
import type { PoliticaDeAprobaciones } from '../../puertos/politica-de-aprobaciones.js';

type Orden = OrdenesEntreModulos['bancos.control_de_aprobacion'];

/**
 * La orden `bancos.control_de_aprobacion`: si el medio lleva aprobación y si se suma por beneficiario. Con ello otro
 * módulo pide una segunda persona también cuando el monto no llega al nivel (fecha pasada, a nombre de un tercero).
 */
export class ConsultarControlDeAprobacion {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; politica: PoliticaDeAprobaciones }) {}

  ejecutar(operador: Operador, { tipo }: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, politica } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const reglas = await politica.reglas(operador);
      const encendida = new EvaluadorDeAprobacion(reglas).podriaPedirla({ tipo, pideElConcepto: true });
      return { encendida, acumula: reglas.acumularPor !== 'no' };
    });
  }
}
