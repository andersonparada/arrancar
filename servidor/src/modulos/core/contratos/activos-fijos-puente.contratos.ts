/**
 * Lo que Activos fijos dice de dónde quedó el costo de cada compra, para que la puente de compras de activos se salde
 * sola (CT-ORI-g; `docs/modulos/diseno-contabilidad.md`). Los montos van en centavos enteros, siempre positivos.
 */

/** De qué compra viene un costo y dónde lo dejó el Libro de compras. */
export interface CompraDelCosto {
  documentoId: string;
  lineaId: string;
  /** Concepto con que se registró la compra o la nota. */
  conceptoDeCompraId: string;
  esNotaDeCredito: boolean;
  /** La línea lleva la marca de activo fijo: su costo está en la puente. `false`: una nota sin marca, que abonó el gasto. */
  enPuente: boolean;
  costoCentavos: number;
  ivaNoAcreditableCentavos: number;
  /** En una nota de crédito, la emisión de la factura que corrige; si no, `null`. */
  emisionDeLaFacturaAfectada: string | null;
}

/** El evento que registró el costo raíz y el dato con que se busca. */
export interface HallazgoDeSalida {
  evento: string;
  llave: 'descarteId' | 'activoId' | 'mejoraId' | 'clasificacionId';
  valor: string;
}

/** Un costo dentro de `activo_capitalizado` y `mejora_capitalizada` (versiones 2 y 3). */
export interface CostoDeEvento {
  costoId: string;
  /** La fecha propia del costo (versión 3), no la del día en que se registra: dice de qué año es. */
  fechaDelCosto: string;
  origen: 'linea_de_compra' | 'manual' | 'saldo_inicial' | 'division' | 'de_otro_modulo' | 'inventario';
  claseDeCosto: string;
  documentoDeCompraId: string | null;
  lineaDeDocumentoId: string | null;
  montoCentavos: number;
  aplicaAlLibroFiscal: boolean;
  noEsEdificacion: boolean;
  /** `null` en los costos que no vienen de una línea del libro. */
  compra: CompraDelCosto | null;
  conceptoDeGastoId: string | null;
  contrapartida: string | null;
  /** El costo raíz de la cadena de reclasificaciones: con él se halla su partida. */
  clasificacionId: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Se descartó una línea de la bandeja: su costo sale de la puente. */
    'activos-fijos.linea_descartada': CompraDelCosto & {
      empresaId: string;
      descarteId: string;
      fecha: string;
      causa: 'saldos_iniciales' | 'gasto' | null;
      conceptoDeGastoId: string | null;
      /** Solo en un descarte anterior a CT-ORI-g que se completa: cuándo se descartó de verdad. */
      descartadaEn: string | null;
    };
    /** Se devolvió a la bandeja una línea descartada. */
    'activos-fijos.linea_devuelta': CompraDelCosto & { empresaId: string; descarteId: string; fecha: string };
    /** Se completó el concepto de gasto que le faltaba a una salida. */
    'activos-fijos.concepto_de_gasto_completado': {
      empresaId: string;
      fecha: string;
      conceptoDeGastoId: string;
      /** `descarteId`, o el id del costo raíz del bien de control. */
      salidaId: string;
      tipo: 'descarte' | 'costo';
      /** Con qué evento se halla la salida. */
      salida: HallazgoDeSalida;
    };
  }
}
