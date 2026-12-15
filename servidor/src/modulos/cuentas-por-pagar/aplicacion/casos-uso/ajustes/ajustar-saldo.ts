import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { ejecutarYPublicar } from '../ejecutar-y-publicar.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aQuetzales } from '../../../dominio/conversion-de-moneda.js';
import { EFECTO_DE_LA_CAUSA } from '../../../dominio/ajustes.js';
import { motivoValido } from '../../../dominio/ciclo-de-vida.js';
import { AjusteRegistrado } from '../../../dominio/eventos-de-ajustes.js';
import type { DocumentoConAplicaciones, DocumentoPorPagar } from '../../../dominio/documento-por-pagar.js';
import { exigirNotaFueraDeContrasena } from '../../../dominio/nota-en-contrasena.js';
import {
  exigirFechaDeAjuste,
  exigirNotaQueSeAjusta,
  validarAjuste,
  type AjusteValido,
} from '../../../dominio/reglas-de-ajuste.js';
import type { FichaDelDocumentoPorPagarDto } from '../../dto/documento-por-pagar.dto.js';
import { dtoDeFicha } from '../../dto/ficha-del-documento.dto.js';
import { bloquear } from '../acciones/dependencias-de-acciones.js';
import { filaExistente, saldoDeLaFila } from '../aplicaciones/dependencias-de-aplicaciones.js';
import { topeDeLaEmpresa } from '../tope-de-la-empresa.js';
import { tipoConfirmadoDeLaFecha } from '../tipo-de-la-fecha.js';
import { fichaDeLaNota, RECURSO_DE_AJUSTES, type DependenciasDeAjustes } from './dependencias-de-ajustes.js';

export interface PeticionDeAjuste {
  notaId: string;
  /** Dinero como texto con dos decimales. */
  monto: string;
  /** `AAAA-MM-DD`; hoy si falta. */
  fecha?: string;
  causa: string;
  motivo: string;
  referencia?: string | null;
  /** Acepta que, por falta de publicación, se use el tipo de cambio anterior (hasta 7 días). */
  confirmarTipoAnterior?: boolean;
}

/**
 * Da de baja (todo o parte) el saldo libre de una nota de crédito registrada o autorizada (U13). Pide la carga inicial
 * antes de bloquear la nota; audita `ajustar` con la ficha de la nota como estaba y publica `ajuste_registrado` al
 * confirmar.
 */
export class AjustarSaldo {
  constructor(private readonly dependencias: DependenciasDeAjustes) {}

  /**
   * @throws RecursoNoEncontrado si la nota no existe.
   * @throws MotivoInvalido, NoEsNotaConSaldo, NotaPendienteNoSeAjusta, NotaEnContrasena, CausaDeAjusteInvalida, MontoDeAjusteInvalido,
   * AjusteMayorQueElSaldoLibre, DiferenciaMenorSobreElTope, ReferenciaObligatoria, FechaDeAjusteInvalida, TipoAnteriorSinConfirmar
   */
  async ejecutar(operador: Operador, pedido: PeticionDeAjuste): Promise<FichaDelDocumentoPorPagarDto> {
    const motivo = motivoValido(pedido.motivo);
    const resultado = await ejecutarYPublicar(this.dependencias, operador, {
      trabajo: async () => {
        const { fechaDeInicio } = await this.dependencias.cargaInicial.obtener(operador);
        const evento = await this.ajustar(operador, { ...pedido, motivo }, fechaDeInicio);
        const ficha = await fichaDeLaNota(this.dependencias, operador, { notaId: pedido.notaId, fechaDeInicio });
        return { evento, ficha };
      },
      eventos: (resultado) => [resultado.evento],
    });
    return resultado.ficha;
  }

  private async ajustar(
    operador: Operador,
    pedido: PeticionDeAjuste,
    fechaDeInicio: string | null,
  ): Promise<AjusteRegistrado> {
    const guardado = await this.notaAjustable(pedido.notaId);
    const fecha = await this.fechaValida(operador, pedido, fechaDeInicio);
    const tipoDeCambio = await tipoConfirmadoDeLaFecha(
      this.dependencias.tiposDeCambio,
      { moneda: guardado.documento.moneda, fecha, contexto: operador },
      pedido.confirmarTipoAnterior,
    );
    const valido = await this.datosValidos(operador, guardado.documento, { pedido, tipoDeCambio });
    const ajusteId = await this.guardar({ guardado, valido }, { pedido, fecha, tipoDeCambio });
    return eventoDeAjuste({
      empresaId: operador.empresaId,
      ajusteId,
      nota: guardado.documento,
      valido,
      fecha,
      tipoDeCambio,
    });
  }

  private async notaAjustable(notaId: string): Promise<DocumentoConAplicaciones> {
    const guardado = await bloquear(this.dependencias.documentos, notaId);
    exigirNotaQueSeAjusta(guardado.documento);
    exigirNotaFueraDeContrasena(guardado.documento, guardado.contrasenaVigente);
    return guardado;
  }

  /** Guarda el ajuste con el tipo de su fecha y lo audita con la ficha de la nota como estaba. */
  private async guardar(
    { guardado, valido }: { guardado: DocumentoConAplicaciones; valido: AjusteValido },
    { pedido, fecha, tipoDeCambio }: { pedido: PeticionDeAjuste; fecha: string; tipoDeCambio: string },
  ): Promise<string> {
    const nuevo = { ...valido, fecha, motivo: pedido.motivo, tipoDeCambio };
    const ajusteId = await this.dependencias.ajustes.agregar(guardado.documento, nuevo);
    await this.auditar(ajusteId, guardado, pedido.motivo);
    return ajusteId;
  }

  private auditar(ajusteId: string, nota: DocumentoConAplicaciones, motivo: string): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_AJUSTES,
      registroId: ajusteId,
      accion: 'ajustar',
      anterior: dtoDeFicha(nota),
      motivo,
    });
  }

  /** El tope de «diferencia menor» es en quetzales: en una nota extranjera se compara su equivalente al tipo del ajuste (U-1). */
  private async datosValidos(
    operador: Operador,
    documento: DocumentoPorPagar,
    { pedido, tipoDeCambio }: { pedido: PeticionDeAjuste; tipoDeCambio: string },
  ) {
    const { consultas, topeDeDiferencia } = this.dependencias;
    const saldoLibreCentavos = saldoDeLaFila(await filaExistente(consultas, pedido.notaId));
    const datos = { montoCentavos: aCentavos(pedido.monto), causa: pedido.causa, referencia: pedido.referencia };
    const tope = await topeDeLaEmpresa(topeDeDiferencia, operador, tipoDeCambio);
    return validarAjuste({ documento, saldoLibreCentavos }, datos, tope);
  }

  private async fechaValida(operador: Operador, pedido: PeticionDeAjuste, fechaDeInicio: string | null) {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    const recepciones = await this.dependencias.fechasDeEntrada.deDocumentos([pedido.notaId]);
    exigirFechaDeAjuste(fecha, hoy, { recepcion: recepciones.get(pedido.notaId) ?? null, fechaDeInicio });
    return fecha;
  }
}

function eventoDeAjuste(datos: {
  empresaId: string;
  ajusteId: string;
  nota: DocumentoPorPagar;
  valido: AjusteValido;
  fecha: string;
  tipoDeCambio: string;
}): AjusteRegistrado {
  const { nota, valido, tipoDeCambio, ...resto } = datos;
  return new AjusteRegistrado({
    ...resto,
    documentoId: nota.id,
    proveedorId: nota.proveedorId,
    serie: nota.serie,
    numero: nota.numero,
    montoCentavos: valido.montoCentavos,
    montoEnQuetzalesCentavos: aQuetzales(valido.montoCentavos, { moneda: nota.moneda, tipoDeCambio }),
    causa: valido.causa,
    efecto: EFECTO_DE_LA_CAUSA[valido.causa],
    referencia: valido.referencia,
  });
}
