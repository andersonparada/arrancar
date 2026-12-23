import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ContraparteDeOtraCuenta } from '../../../dominio/errores-de-contrato.js';
import type { CambioDeContrato, ContratoDto, FichaDeContratoDto } from '../../dto/contrato.dto.js';
import { regenerarElCalendario } from './calendario-de-rentas.js';
import { avisarEdicionDeContrato } from './aviso-de-cambio-de-contrato.js';
import { contratoParaAuditar } from './contrato-para-auditar.js';
import { especieDelContrato } from './especie-del-contrato.js';
import { contratoExistente, RECURSO_DE_CONTRATOS, type DependenciasDeContratos } from './dependencias-de-contratos.js';
import { publicarContratoRegistrado } from './eventos-de-contratos.js';
import { fichaDelContrato } from './ficha-del-contrato.js';
import { exigirParcelasDelContrato } from './parcelas-del-contrato.js';
import { exigirUsosCedidosSinCambio } from './usos-del-contrato.js';

interface EdicionDeContrato {
  contratoId: string;
  solicitud: CambioDeContrato;
}

export class EditarContrato {
  constructor(private readonly dependencias: DependenciasDeContratos) {}

  /**
   * Cambia las condiciones de un contrato vigente y deja en la auditoría cómo estaba (con sus parcelas y cuotas). Regenera
   * solo las cuotas pendientes que vencen desde hoy. La localidad,
   * la clase y el lado no cambian. La contraparte conserva el nombre con que se registró si no cambió.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   * @throws ContratoNoVigente si ya está terminado o anulado.
   * @throws CambioDeLocalidadOClaseDeContrato si intenta cambiar la localidad, la clase o el lado.
   * @throws CambioQueDescuadraElUsoCedido si el contrato abrió el uso cedido y cambian sus parcelas o su inicio.
   * @throws ContraparteDeOtraCuenta, ParcelaDeContratoDeOtraLocalidad, ParcelasDeContratoInvalidas, ContratoInvalido o
   * RentaIncoherenteConLaClase si los datos no sirven.
   * @throws ErrorEsperado de un módulo de rubro si el cambio dejaría renta devengada sin sustento (Cultivos).
   */
  ejecutar(operador: Operador, { contratoId, solicitud }: EdicionDeContrato): Promise<FichaDeContratoDto> {
    const { unidadDeTrabajo, contratos, auditoria } = this.dependencias;
    const { parcelas, confirmarMismaUnidad = false, ...datos } = solicitud;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const contrato = await contratoExistente(contratos, contratoId);
      const anterior = await contratoParaAuditar(this.dependencias, contratoId);
      const { contraparte, especie } = await this.loElegido(operador, { datos, anterior });
      await exigirParcelasDelContrato(this.dependencias, { localidadId: datos.localidadId, parcelas });
      await exigirUsosCedidosSinCambio(this.dependencias, { contratoId, fechaDeInicio: datos.fechaDeInicio, parcelas });
      contrato.corregir({ ...datos, ...especie }, contraparte);
      const edicion = { contrato, parcelas, anterior, confirmarMismaUnidad };
      const motivo = await avisarEdicionDeContrato(this.dependencias, operador, edicion);
      await contratos.guardar(contrato);
      await contratos.reemplazarParcelas(contrato, parcelas);
      const cuotas = await regenerarElCalendario(this.dependencias, operador, contrato);
      const entrada = { recurso: RECURSO_DE_CONTRATOS, registroId: contratoId, accion: 'corregir' } as const;
      await auditoria.registrar({ ...entrada, anterior, motivo });
      await publicarContratoRegistrado(this.dependencias, contrato, { parcelas, cuotas });
      return fichaDelContrato(this.dependencias, operador, contratoId);
    });
  }

  /** La contraparte y lo de Inventarios, según lo que el contrato ya tenía. */
  private async loElegido(
    operador: Operador,
    { datos, anterior }: { datos: Omit<CambioDeContrato, 'parcelas'>; anterior: ContratoDto },
  ) {
    const contraparte = await this.nombreDeLaContraparte(anterior, datos.contraparteId);
    const especie = await especieDelContrato(this.dependencias, operador, { datos, anterior });
    return { contraparte, especie };
  }

  private async nombreDeLaContraparte(
    anterior: { contraparteId: string; contraparte: string },
    contraparteId: string,
  ): Promise<string> {
    if (anterior.contraparteId === contraparteId) return anterior.contraparte;
    const nombre = await this.dependencias.referencias.nombreDelTercero(contraparteId);
    if (!nombre) throw new ContraparteDeOtraCuenta();
    return nombre;
  }
}
