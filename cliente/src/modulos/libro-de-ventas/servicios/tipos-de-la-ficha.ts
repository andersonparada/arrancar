import type { EstadoDeDocumento, TipoDeDocumento } from './documentos.api';

export interface TotalesDeVenta {
  total: string;
  gravadoBienes: string;
  gravadoServicios: string;
  exento: string;
  exportacion: string;
  iva: string;
  otrosImpuestos: string;
}

export interface NotaDeLaFactura {
  id: string;
  tipo: TipoDeDocumento;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  total: string;
  estado: EstadoDeDocumento;
}
