import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { DocumentoYaAnulado } from '../../../dominio/errores-de-baja.js';
import { EmpresaSinDatosFiscales } from '../../../dominio/errores-de-documento.js';
import { fechaLegible, primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import { montoSinNotas } from '../../../dominio/retenciones/ajuste-por-nota-de-credito.js';
import { valorarRetencionInformada } from '../../../dominio/retenciones/avisos-de-retenciones.js';
import {
  DocumentoNoAdmiteRetenciones,
  DocumentoSinCliente,
  RetencionInvalida,
  RetencionRepetida,
} from '../../../dominio/retenciones/errores-de-retenciones.js';
import {
  REGLAS_INFORMABLES,
  cuentaSoloConConstancia,
  TIPOS_QUE_ADMITEN_RETENCION_INFORMADA,
  type ReglaDeRetencion,
} from '../../../dominio/retenciones/reglas-de-retencion.js';
import { nuevaRetencion } from '../../../dominio/retenciones/retencion-recibida.js';
import { retencionADto, type ResultadoConAvisosDto, type RetencionRecibidaDto } from '../../dto/retenciones.dto.js';
import type { SolicitudDeRetencionInformada } from '../../dto/solicitud-de-retenciones.js';
import { revisarElPeriodo } from '../documentos/guardia-del-periodo.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

/** Dónde se registra la retención: el documento de la venta o, sin él, el saldo inicial de un cliente. */
interface Destino {
  documentoId: string | null;
  clienteId: string;
  fecha: string;
  referenciaDeSaldoInicial: string | null;
}

const MAXIMO_DE_CENTAVOS = 99_999_999_999_999;

function centavosValidos(texto: string, campo: string): number {
  const valor = aCentavos(texto);
  if (!Number.isSafeInteger(valor) || valor < 0 || valor > MAXIMO_DE_CENTAVOS) {
    throw new RetencionInvalida(`"${campo}" no es un monto válido.`);
  }
  return valor;
}

/** Base mayor que cero, monto entre cero y la base y porcentaje opcional entre 0 y 100. */
function montosValidos(solicitud: SolicitudDeRetencionInformada) {
  const base = centavosValidos(solicitud.base, 'Base');
  const monto = centavosValidos(solicitud.monto, 'Monto');
  if (base <= 0) throw new RetencionInvalida('La base de la retención debe ser mayor que cero.');
  if (monto > base) throw new RetencionInvalida('El monto de la retención no puede pasar de su base.');
  const porcentaje = solicitud.porcentaje ? centavosValidos(solicitud.porcentaje, 'Porcentaje') : null;
  if (porcentaje !== null && porcentaje > 10000) throw new RetencionInvalida('El porcentaje va de 0 a 100.');
  return { base, monto, porcentaje };
}

/**
 * El usuario (o la cartera, con la orden `registrar_retencion_recibida`) informa una retención que un cliente practicó
 * sin estar marcado como agente o con otra tasa (§3.5, §7.5). Va sobre un documento vigente del cliente o sobre un
 * saldo inicial. Lleva aviso (y la marca de indebida) si contradice el régimen de la empresa en el mes. Nace
 * `informada`, con el período del mes de la factura; el de la constancia lo fija `RegistrarConstancia`.
 */
export class RegistrarRetencionInformada {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /**
   * @throws RecursoNoEncontrado, DocumentoYaAnulado, DocumentoNoAdmiteRetenciones, DocumentoSinCliente, DocumentoNoAdmiteRetenciones, RetencionInvalida, RetencionRepetida,
   *   EmpresaSinDatosFiscales, PeriodoDeclarado.
   */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeRetencionInformada,
  ): Promise<ResultadoConAvisosDto<RetencionRecibidaDto>> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, solicitud));
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeRetencionInformada) {
    if (!(REGLAS_INFORMABLES as readonly string[]).includes(solicitud.regla)) {
      throw new RetencionInvalida('Esa regla no se informa a mano: la calcula el sistema.');
    }
    const montos = montosValidos(solicitud);
    const destino = await this.destinoDe(operador, solicitud);
    const periodo = primerDiaDelMes(destino.fecha);
    // La de un saldo inicial no entra en ningún ISR mensual: que su mes esté declarado no la bloquea.
    const sinPeriodo = cuentaSoloConConstancia(solicitud.regla) || destino.documentoId === null;
    const avisosDelPeriodo = sinPeriodo ? [] : await revisarElPeriodo(this.dependencias.control, periodo);
    const regimen = await this.regimenDelMes(operador, periodo);
    await this.exigirQueNoEsteRepetida(destino.documentoId, solicitud.regla);
    const valoracion = valorarRetencionInformada(solicitud.regla, regimen);
    const montoAntesDeNotas = await this.montoDePartida(destino.documentoId, montos);
    const retencion = {
      ...this.nueva({ solicitud, montos, destino, periodo, operador }, valoracion.esIndebida),
      montoAntesDeNotas,
    };
    await this.dependencias.retenciones.agregar([retencion]);
    return { resultado: retencionADto(retencion), avisos: [...avisosDelPeriodo, ...valoracion.avisos] };
  }

  private nueva(
    datos: {
      solicitud: SolicitudDeRetencionInformada;
      montos: { base: number; monto: number; porcentaje: number | null };
      destino: Destino;
      periodo: string;
      operador: Operador;
    },
    esIndebida: boolean,
  ) {
    const { solicitud, montos, destino, periodo, operador } = datos;
    return nuevaRetencion(
      { regla: solicitud.regla, base: montos.base, porcentaje: montos.porcentaje, monto: montos.monto },
      {
        ...destino,
        fechaDelDocumento: destino.fecha,
        empresaId: operador.empresaId,
        origen: destino.documentoId ? 'informada' : 'saldo_inicial',
        periodoDeAplicacion: periodo,
        esIndebida,
        motivo: solicitud.motivo?.trim() || null,
      },
    );
  }

  /** Lo informado ya viene rebajado por las notas vigentes de la factura: se guarda su equivalente sin notas (§5.7). */
  private async montoDePartida(documentoId: string | null, montos: { base: number; monto: number }): Promise<number> {
    if (!documentoId) return montos.monto;
    const factura = await this.dependencias.repositorio.facturaConNotas(documentoId, true);
    if (!factura) return montos.monto;
    return montoSinNotas(montos.monto, montos.base, {
      total: factura.total,
      notasDeCredito: factura.totalDeNotasDeCredito,
    });
  }

  private async regimenDelMes(operador: Operador, periodo: string) {
    const regimen = await this.dependencias.historial.regimenEn(operador.empresaId, periodo, false);
    if (!regimen) throw new EmpresaSinDatosFiscales(periodo);
    return regimen;
  }

  private async exigirQueNoEsteRepetida(documentoId: string | null, regla: ReglaDeRetencion): Promise<void> {
    if (documentoId && (await this.dependencias.retenciones.existeVigenteConLaRegla(documentoId, regla))) {
      throw new RetencionRepetida(regla);
    }
  }

  private async destinoDe(operador: Operador, solicitud: SolicitudDeRetencionInformada): Promise<Destino> {
    return solicitud.documentoId ? this.delDocumento(solicitud.documentoId) : this.delSaldoInicial(operador, solicitud);
  }

  private async delDocumento(documentoId: string): Promise<Destino> {
    const guardado = await this.dependencias.repositorio.buscar(documentoId, true);
    if (!guardado) throw new RecursoNoEncontrado('El documento');
    if (guardado.hechos.anulado) throw new DocumentoYaAnulado();
    if (!TIPOS_QUE_ADMITEN_RETENCION_INFORMADA.includes(guardado.ficha.tipo)) throw new DocumentoNoAdmiteRetenciones();
    if (!guardado.clienteId) throw new DocumentoSinCliente();
    return {
      documentoId,
      clienteId: guardado.clienteId,
      fecha: guardado.ficha.fechaEmision,
      referenciaDeSaldoInicial: null,
    };
  }

  private async delSaldoInicial(operador: Operador, solicitud: SolicitudDeRetencionInformada): Promise<Destino> {
    const { clienteId, referenciaDeSaldoInicial, fecha } = solicitud;
    if (!clienteId || !referenciaDeSaldoInicial?.trim() || !fecha) {
      throw new RetencionInvalida('Sin documento, diga el cliente, la referencia del saldo inicial y su fecha.');
    }
    if (!(await this.dependencias.catalogos.cliente(clienteId))) throw new RecursoNoEncontrado('El cliente');
    await this.exigirAnteriorAlInicio(operador, fecha);
    return { documentoId: null, clienteId, fecha, referenciaDeSaldoInicial: referenciaDeSaldoInicial.trim() };
  }

  /**
   * El saldo inicial es de antes de empezar: desde la fecha de inicio, la factura va en el libro. La fecha se lee con el
   * bloqueo que usa el registro de documentos, así no cambia a la vez.
   */
  private async exigirAnteriorAlInicio(operador: Operador, fecha: string): Promise<void> {
    const inicio = await this.dependencias.datosDeLaEmpresa.fechaDeInicio(operador);
    if (inicio === null || fecha < inicio) return;
    throw new RetencionInvalida(
      `La fecha del saldo inicial debe ser anterior a la fecha de inicio (${fechaLegible(inicio)}). Si la factura es de esa fecha o posterior, regístrela en el libro.`,
    );
  }
}
