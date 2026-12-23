import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DatosFiscalesDeCliente } from '../../../dominio/datos-fiscales-de-cliente.js';
import type { DocumentoDeVenta } from '../../../dominio/documento-de-venta.js';
import type { RegimenDelMes } from '../../../dominio/regimen-de-la-empresa.js';
import {
  constanciaDeLaFacturaEspecial,
  type ConstanciaRecibida,
} from '../../../dominio/retenciones/constancia-recibida.js';
import { ConstanciaRepetida, FacturaEspecialSinCliente } from '../../../dominio/retenciones/errores-de-retenciones.js';
import { periodoPropuestoAlNacer } from '../../../dominio/retenciones/periodo-de-aplicacion.js';
import type { ImpuestoRetenido } from '../../../dominio/retenciones/reglas-de-retencion.js';
import {
  nuevaRetencion,
  type RetencionEsperada,
  type RetencionRecibida,
} from '../../../dominio/retenciones/retencion-recibida.js';
import { proponerRetenciones } from '../../../dominio/retenciones/retenciones-esperadas.js';
import { retencionesDeFacturaEspecial } from '../../../dominio/retenciones/retenciones-de-factura-especial.js';
import type { RepositorioDeDatosFiscalesDeCliente } from '../../puertos/repositorio-de-datos-fiscales-de-cliente.js';
import type {
  LectorDeConfiguracionDeRetenciones,
  RepositorioDeConstancias,
  RepositorioDeRetenciones,
} from '../../puertos/puertos-de-retenciones.js';

export interface DependenciasAlRegistrar {
  datosFiscales: RepositorioDeDatosFiscalesDeCliente;
  configuracionDeRetenciones: LectorDeConfiguracionDeRetenciones;
  retenciones: RepositorioDeRetenciones;
  constancias: RepositorioDeConstancias;
}

/** Lo que se guarda junto con el documento recién armado. */
export interface RetencionesPreparadas {
  retenciones: RetencionRecibida[];
  constancias: ConstanciaRecibida[];
  avisos: string[];
}

export const AVISO_DEL_ISR_DE_LA_FACTURA_ESPECIAL =
  'El ISR retenido en la factura especial queda como informativo: confirme con su contador si se acredita a los pagos trimestrales.';

const VACIAS: RetencionesPreparadas = { retenciones: [], constancias: [], avisos: [] };

/** El número de la constancia de una factura especial: el del propio documento (con su serie si la tiene), hasta 40 caracteres. */
const numeroDeLaConstancia = (documento: DocumentoDeVenta): string => {
  const completo = documento.serie ? `${documento.serie}-${documento.numero}` : documento.numero;
  return completo.length <= 40 ? completo : documento.numero;
};

/**
 * Propone y guarda las retenciones de un documento recién armado (§7.1 paso 7): las esperadas de §7.3 con los datos
 * fiscales del cliente y el régimen de la empresa en el mes, o, en la factura especial recibida, las dos del
 * comprador con su constancia (el propio documento). Se prepara antes de guardar el documento (puede rechazarlo) y se
 * guarda después (las retenciones llevan llave al documento).
 */
export class RetencionesAlRegistrar {
  constructor(private readonly dependencias: DependenciasAlRegistrar) {}

  /**
   * @throws FacturaEspecialSinCliente, ConstanciaRepetida.
   */
  async preparar(
    operador: Operador,
    documento: DocumentoDeVenta,
    regimen: RegimenDelMes,
  ): Promise<RetencionesPreparadas> {
    if (documento.tipo === 'factura_especial_recibida') return this.deLaFacturaEspecial(operador, documento, regimen);
    if (documento.clienteId === null) return VACIAS;
    const datos = await this.dependencias.datosFiscales.buscar(documento.clienteId);
    const configuracion = await this.dependencias.configuracionDeRetenciones.paraEmpresa(operador);
    const esperadas = proponerRetenciones({
      tipo: documento.tipo,
      regimen,
      cliente: (datos ?? DatosFiscalesDeCliente.porOmision()).instantanea(),
      totales: documento.totales,
      lineas: documento.lineas,
      configuracion,
    });
    return { ...VACIAS, retenciones: this.comoRetenciones(esperadas, documento, 'calculada') };
  }

  /** Guarda lo preparado; el documento ya está guardado. */
  async guardar(preparadas: RetencionesPreparadas): Promise<void> {
    for (const constancia of preparadas.constancias) await this.dependencias.constancias.agregar(constancia);
    await this.dependencias.retenciones.agregar(preparadas.retenciones);
  }

  private comoRetenciones(
    esperadas: readonly RetencionEsperada[],
    documento: DocumentoDeVenta,
    origen: 'calculada' | 'factura_especial',
  ) {
    return esperadas.map((esperada) =>
      nuevaRetencion(esperada, {
        empresaId: documento.empresaId,
        documentoId: documento.id,
        clienteId: documento.clienteId!,
        origen,
        fechaDelDocumento: documento.fechaEmision,
        periodoDeAplicacion: periodoPropuestoAlNacer(documento.fechaEmision),
      }),
    );
  }

  private async deLaFacturaEspecial(
    operador: Operador,
    documento: DocumentoDeVenta,
    regimen: RegimenDelMes,
  ): Promise<RetencionesPreparadas> {
    if (documento.clienteId === null) throw new FacturaEspecialSinCliente();
    const configuracion = await this.dependencias.configuracionDeRetenciones.paraEmpresa(operador);
    const esperadas = retencionesDeFacturaEspecial(documento.totales, configuracion);
    const retenciones = this.comoRetenciones(esperadas, documento, 'factura_especial');
    const constancias = await this.constanciasDelDocumento(documento, retenciones);
    const avisos =
      regimen.regimenIsr === 'utilidades' && esperadas.some((e) => e.regla === 'isr_factura_especial')
        ? [AVISO_DEL_ISR_DE_LA_FACTURA_ESPECIAL]
        : [];
    return { retenciones, constancias, avisos };
  }

  /** Una constancia por impuesto, que es el propio documento; las retenciones quedan ligadas a ella. */
  private async constanciasDelDocumento(documento: DocumentoDeVenta, retenciones: RetencionRecibida[]) {
    const constancias: ConstanciaRecibida[] = [];
    for (const impuesto of ['iva', 'isr'] as const satisfies readonly ImpuestoRetenido[]) {
      const deEsteImpuesto = retenciones.filter((retencion) => retencion.impuesto === impuesto);
      if (deEsteImpuesto.length === 0) continue;
      const constancia = await this.constanciaDe(documento, impuesto, deEsteImpuesto);
      for (const retencion of deEsteImpuesto) retencion.constanciaId = constancia.id;
      constancias.push(constancia);
    }
    return constancias;
  }

  private async constanciaDe(
    documento: DocumentoDeVenta,
    impuesto: ImpuestoRetenido,
    retenciones: RetencionRecibida[],
  ) {
    const datos = {
      empresaId: documento.empresaId,
      clienteId: documento.clienteId!,
      impuesto,
      numero: numeroDeLaConstancia(documento),
      fecha: documento.fechaEmision,
      total: retenciones.reduce((suma, retencion) => suma + retencion.monto, 0),
    };
    if (await this.dependencias.constancias.existeVigente(datos)) throw new ConstanciaRepetida();
    return constanciaDeLaFacturaEspecial(datos);
  }
}
