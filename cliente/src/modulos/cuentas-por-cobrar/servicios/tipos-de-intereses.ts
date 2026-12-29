export interface EstadoDeIntereses {
  encendido: boolean;
  diasDeGracia: number;
  referencia: {
    promedio: number;
    fuente: string;
    fecha: string;
    factor: number;
    maxima: number;
    propuesta: number;
  } | null;
  registradoEn: string | null;
  motivo: string | null;
}

export type UsoDelCliente = 'reventa' | 'produccion';

export interface PactoDeInteres {
  id: string;
  clienteId: string;
  clienteNombre: string;
  tasaAnual: number;
  diasDeGracia: number;
  desde: string;
  hasta: string | null;
  usoDelCliente: UsoDelCliente;
  justificacionDelUso: string;
}

export interface PactoSolicitado {
  clienteId: string;
  tasaAnual: number;
  desde: string;
  usoDelCliente: UsoDelCliente;
  justificacionDelUso: string;
  motivoDeLaTasa: string | null;
  archivoId: string;
  entregoCopia: boolean;
}

export type DocumentoSugerido = 'nota_de_debito' | 'factura' | 'factura_pequeno_contribuyente' | 'comprobante';

export interface InteresDeCargo {
  cargoId: string;
  clienteId: string;
  clienteNombre: string;
  documento: string;
  vencimiento: string;
  capital: string;
  capitalPendiente: string;
  tasaAnual: number;
  desde: string | null;
  dias: number;
  interes: string;
  documentado: string;
  condonado: string;
  pendiente: string;
  iva: string;
  deMas: string;
  topado: boolean;
  deControl: boolean;
  documentoSugerido: DocumentoSugerido;
}

export interface InteresesCorridos {
  encendido: boolean;
  hasta: string;
  cargos: InteresDeCargo[];
  pendiente: string;
}

export interface DocumentoDeInteres {
  id: string;
  documento: string;
  tipo: string;
  fechaEmision: string;
  total: string;
}

export interface InteresesDelCliente extends InteresesCorridos {
  documentosDeInteres: string[];
  documentos: DocumentoDeInteres[];
}

export interface DocumentacionDeInteres {
  clienteId: string;
  documentoId: string;
  lineas: { cargoId: string; importe: string }[];
}

export interface CondonacionDeInteres {
  clienteId: string;
  cargoId: string;
  importe: string;
  motivo: string;
}
