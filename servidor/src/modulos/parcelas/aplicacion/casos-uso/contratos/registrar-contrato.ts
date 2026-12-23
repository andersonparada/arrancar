import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Contrato } from '../../../dominio/contrato.js';
import { ContraparteDeOtraCuenta } from '../../../dominio/errores-de-contrato.js';
import type { FichaDeContratoDto, SolicitudDeContrato } from '../../dto/contrato.dto.js';
import { AbrirUso } from '../usos/abrir-uso.js';
import { CLAVE_DE_CONTRATOS, type DependenciasDeContratos } from './dependencias-de-contratos.js';
import { generarElCalendario } from './calendario-de-rentas.js';
import { publicarContratoRegistrado } from './eventos-de-contratos.js';
import { especieDelContrato } from './especie-del-contrato.js';
import { fichaDelContrato } from './ficha-del-contrato.js';
import { exigirParcelasDelContrato } from './parcelas-del-contrato.js';
import { abrirElUsoCedido } from './usos-del-contrato.js';

export class RegistrarContrato {
  private readonly abrirUso: AbrirUso;

  constructor(private readonly dependencias: DependenciasDeContratos) {
    this.abrirUso = new AbrirUso(dependencias);
  }

  /**
   * Registra un contrato de tenencia con su número correlativo y, si tiene renta periódica, su calendario de cuotas. Si es otorgado y se pidió, abre el uso
   * `cedida_a_terceros` de sus parcelas desde el inicio. Los avisos de la ficha nunca bloquean.
   * @throws ContraparteDeOtraCuenta si el tercero no existe o es de otra cuenta.
   * @throws RecursoNoEncontrado si una parcela no existe o el operador no la ve.
   * @throws ParcelaDeContratoDeOtraLocalidad o ParcelasDeContratoInvalidas si las parcelas no sirven.
   * @throws ContratoInvalido o RentaIncoherenteConLaClase si los datos no sirven.
   * @throws RequiereInventarios, EleccionDeInventariosInvalida o FaltaElegirDeInventarios por el artículo o la unidad.
   * @throws UsosTraslapados si el uso cedido choca con otro uso de la parcela.
   */
  ejecutar(
    operador: Operador,
    { parcelas, abrirUsoCedido, ...datos }: SolicitudDeContrato,
  ): Promise<FichaDeContratoDto> {
    const { unidadDeTrabajo, contratos, referencias, correlativos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const contraparte = await referencias.nombreDelTercero(datos.contraparteId);
      if (!contraparte) throw new ContraparteDeOtraCuenta();
      await exigirParcelasDelContrato(this.dependencias, { localidadId: datos.localidadId, parcelas });
      const { numero, anio } = await correlativos.siguiente(CLAVE_DE_CONTRATOS, datos.fechaDeInicio);
      const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
      const especie = await especieDelContrato(this.dependencias, operador, { datos, anterior: null });
      const identidad = { empresaId, numero, anioDeNumero: anio };
      const contrato = Contrato.registrar(identidad, { ...datos, ...especie }, contraparte);
      await contratos.agregar(contrato, parcelas);
      const cuotas = await generarElCalendario(this.dependencias, operador, contrato);
      if (datos.lado === 'otorgado' && abrirUsoCedido)
        await abrirElUsoCedido(this.abrirUso, operador, { contrato, parcelas });
      await publicarContratoRegistrado(this.dependencias, contrato, { parcelas, cuotas });
      return fichaDelContrato(this.dependencias, operador, contrato.id.valor);
    });
  }
}
