import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  ContraparteInexistente,
  ParcelaDeContratoInexistente,
  ParcelasDeContratoInvalidas,
} from '../../../dominio/errores-de-contrato.js';
import { codigosDeParcelas, type SolicitudDeContratoEnExcel } from '../../contratos-en-excel.js';
import type { FichaDeContratoDto } from '../../dto/contrato.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';
import type { RegistrarContrato } from './registrar-contrato.js';

/** Importar una fila: pasa por el mismo caso de uso del formulario, con la contraparte y las parcelas buscadas por texto. */
export class RegistrarContratoDeExcel {
  constructor(
    private readonly dependencias: DependenciasDeContratos,
    private readonly registrar: RegistrarContrato,
  ) {}

  /**
   * @throws ContraparteInexistente si el NIT o el nombre no es de un tercero activo de la cuenta.
   * @throws ParcelaDeContratoInexistente si algún código no es de una parcela que el operador vea.
   * @throws ParcelasDeContratoInvalidas si la celda de parcelas está vacía.
   */
  ejecutar(operador: Operador, fila: SolicitudDeContratoEnExcel): Promise<FichaDeContratoDto> {
    const { unidadDeTrabajo, consultas, referencias } = this.dependencias;
    const { contraparte, parcelasCodigos, ...datos } = fila;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const contraparteId = await referencias.terceroPorNitONombre(contraparte.trim());
      if (!contraparteId) throw new ContraparteInexistente(contraparte);
      const codigos = codigosDeParcelas(parcelasCodigos);
      if (codigos.length === 0) throw new ParcelasDeContratoInvalidas('Escriba el código de al menos una parcela.');
      const parcelas = [];
      for (const codigo of codigos) {
        const parcelaId = await consultas.buscarIdPorCodigo(codigo);
        if (!parcelaId) throw new ParcelaDeContratoInexistente(codigo);
        parcelas.push({ parcelaId, superficieM2: null });
      }
      return this.registrar.ejecutar(operador, { ...datos, contraparteId, parcelas, abrirUsoCedido: false });
    });
  }
}
