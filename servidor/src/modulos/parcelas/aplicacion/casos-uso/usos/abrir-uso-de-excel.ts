import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ParcelaInexistente } from '../../../dominio/errores-de-uso.js';
import type { FichaDeParcelaDto } from '../../dto/parcela.dto.js';
import type { SolicitudDeUsoEnExcel } from '../../usos-en-excel.js';
import type { DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import type { AbrirUso } from './abrir-uso.js';

/** Importar una fila (usos históricos): pasa por el mismo caso de uso del formulario, con la parcela buscada por su código. */
export class AbrirUsoDeExcel {
  constructor(
    private readonly dependencias: Pick<DependenciasDeParcelas, 'unidadDeTrabajo' | 'consultas'>,
    private readonly abrir: AbrirUso,
  ) {}

  /**
   * @throws ParcelaInexistente si el código no es de ninguna parcela que el operador vea.
   */
  ejecutar(operador: Operador, { parcelaCodigo, ...solicitud }: SolicitudDeUsoEnExcel): Promise<FichaDeParcelaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const parcelaId = await consultas.buscarIdPorCodigo(parcelaCodigo.trim().toUpperCase());
      if (!parcelaId) throw new ParcelaInexistente(parcelaCodigo);
      return this.abrir.ejecutar(operador, { parcelaId, solicitud });
    });
  }
}
