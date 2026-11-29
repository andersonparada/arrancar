import type { LineaCalculada } from '../calculo-de-lineas.js';
import type { AgenteDeRetencionDeIvaDeCliente, PropiedadesFiscalesDeCliente } from '../datos-fiscales-de-cliente.js';
import type { RegimenDelMes } from '../regimen-de-la-empresa.js';
import type { TipoDeDocumento } from '../tipos-de-documento.js';
import type { TotalesDelDocumento } from '../totales-del-documento.js';
import { isrPorEscalones, porcentajeDe, type ConfiguracionDeRetenciones } from './configuracion-de-retenciones.js';
import type { RetencionEsperada } from './retencion-recibida.js';
import type { ReglaDeRetencion } from './reglas-de-retencion.js';

/** Lo que las reglas de §7.3 necesitan saber del documento, de la empresa en el mes y del cliente. */
export interface EntradaDeRetencionesEsperadas {
  tipo: TipoDeDocumento;
  regimen: RegimenDelMes;
  cliente: PropiedadesFiscalesDeCliente;
  totales: TotalesDelDocumento;
  lineas: readonly LineaCalculada[];
  configuracion: ConfiguracionDeRetenciones;
}

/** Facturas de la familia general: llevan IVA y a ellas se les retiene el IVA de un agente y el ISR del opcional simplificado. */
const FACTURAS_GENERALES: readonly TipoDeDocumento[] = ['factura', 'factura_cambiaria'];
const FACTURAS_DE_PEQUENO: readonly TipoDeDocumento[] = [
  'factura_pequeno_contribuyente',
  'factura_pequeno_contribuyente_electronico',
];

const REGIMENES_DE_PEQUENO = ['pequeno_contribuyente', 'pequeno_contribuyente_electronico'];

function deIva(regla: ReglaDeRetencion, base: number, porcentaje: number): RetencionEsperada[] {
  if (base <= 0) return [];
  return [{ regla, base, porcentaje, monto: porcentajeDe(base, porcentaje) }];
}

/** IVA de las líneas de bien (lo agropecuario que exporta el cliente) o de todas las demás. */
function ivaDeLasLineas(lineas: readonly LineaCalculada[], delBien: boolean): number {
  return lineas.reduce((suma, linea) => ((linea.tipo === 'bien') === delBien ? suma + linea.iva : suma), 0);
}

/** Exportador: 65 % del IVA de lo agropecuario (líneas de bien) y 15 % del de lo demás; el mínimo es sobre el total. */
function delExportador(entrada: EntradaDeRetencionesEsperadas): RetencionEsperada[] {
  const { cliente, lineas, totales, configuracion } = entrada;
  if (totales.total < configuracion.minimoIva) return [];
  if (!cliente.exportaProductosAgropecuarios) {
    return deIva('iva_exportador', totales.iva, configuracion.porcentajeExportador);
  }
  return [
    ...deIva(
      'iva_exportador_agropecuario',
      ivaDeLasLineas(lineas, true),
      configuracion.porcentajeExportadorAgropecuario,
    ),
    ...deIva('iva_exportador', ivaDeLasLineas(lineas, false), configuracion.porcentajeExportador),
  ];
}

/** El IVA completo del documento a la tasa de la regla, si el total llega al mínimo. */
function conMinimo(
  entrada: EntradaDeRetencionesEsperadas,
  regla: ReglaDeRetencion,
  tasa: { minimo: number; porcentaje: number },
): RetencionEsperada[] {
  if (entrada.totales.total < tasa.minimo) return [];
  return deIva(regla, entrada.totales.iva, tasa.porcentaje);
}

type Estrategia = (entrada: EntradaDeRetencionesEsperadas) => RetencionEsperada[];

/** Qué retiene cada clase de agente de IVA al cliente de régimen general. */
const IVA_DE_CADA_AGENTE: Record<AgenteDeRetencionDeIvaDeCliente, Estrategia> = {
  ninguno: () => [],
  exportador: delExportador,
  contribuyente_especial: (entrada) => {
    const { minimoIva: minimo, porcentajeContribuyenteEspecial: porcentaje } = entrada.configuracion;
    return conMinimo(entrada, 'iva_contribuyente_especial', { minimo, porcentaje });
  },
  otro: (entrada) => {
    const { minimoIva: minimo, porcentajeOtroAgente: porcentaje } = entrada.configuracion;
    return conMinimo(entrada, 'iva_otro_agente', { minimo, porcentaje });
  },
  sector_publico: (entrada) => {
    const { minimoSectorPublico: minimo, porcentajeSectorPublico: porcentaje } = entrada.configuracion;
    return conMinimo(entrada, 'iva_sector_publico', { minimo, porcentaje });
  },
};

/** 5 % del total de la factura de pequeño contribuyente, solo si el total **supera** el umbral y el cliente es agente que lo retiene. */
function delPequenoContribuyente(entrada: EntradaDeRetencionesEsperadas): RetencionEsperada[] {
  const { cliente, totales, configuracion } = entrada;
  const retiene = cliente.agenteDeRetencionIva !== 'ninguno' && cliente.retieneIvaAPequenoContribuyente;
  if (!retiene || totales.total <= configuracion.umbralPequenoContribuyente) return [];
  return deIva('iva_pequeno_contribuyente', totales.total, configuracion.porcentajePequenoContribuyente);
}

/** ISR del opcional simplificado: sobre la base sin IVA, 5 % hasta el límite del tramo y 7 % del excedente, si la base supera el mínimo. */
function delIsrOpcionalSimplificado(entrada: EntradaDeRetencionesEsperadas): RetencionEsperada[] {
  const { totales, configuracion } = entrada;
  const base = totales.total - totales.iva;
  if (!entrada.cliente.retieneIsr || base <= 0 || base <= configuracion.minimoIsr) return [];
  return [{ regla: 'isr_opcional_simplificado', base, porcentaje: null, monto: isrPorEscalones(base, configuracion) }];
}

function paraElIva(entrada: EntradaDeRetencionesEsperadas): RetencionEsperada[] {
  const { regimen, tipo } = entrada;
  if (regimen.regimenIva === 'general' && !regimen.esAgenteDeRetencionIva && FACTURAS_GENERALES.includes(tipo)) {
    return IVA_DE_CADA_AGENTE[entrada.cliente.agenteDeRetencionIva](entrada);
  }
  if (REGIMENES_DE_PEQUENO.includes(regimen.regimenIva) && FACTURAS_DE_PEQUENO.includes(tipo)) {
    return delPequenoContribuyente(entrada);
  }
  return [];
}

function paraElIsr(entrada: EntradaDeRetencionesEsperadas): RetencionEsperada[] {
  const { regimen, tipo } = entrada;
  if (regimen.regimenIsr !== 'opcional_simplificado' || !FACTURAS_GENERALES.includes(tipo)) return [];
  return delIsrOpcionalSimplificado(entrada);
}

/**
 * Las retenciones que se esperan al registrar un documento (§7.3), con el régimen de la empresa **en el mes**: la nota
 * de débito, la de crédito, la de abono y la factura especial no proponen nada (la nota de crédito ajusta las de su
 * factura; la especial lleva sus dos propias); los regímenes sin retención (primario y pecuario, no afiliado,
 * derogados) tampoco. Cada una guarda su porcentaje y su base: un cambio de tasa no reescribe el pasado.
 */
export function proponerRetenciones(entrada: EntradaDeRetencionesEsperadas): RetencionEsperada[] {
  return [...paraElIva(entrada), ...paraElIsr(entrada)];
}
