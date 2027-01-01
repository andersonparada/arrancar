import type {
  BodegaDeFacturas,
  PoliticaDeCotejo,
  RepositorioDeFacturas,
  VecinosDeLaFactura,
} from '../../puertos/facturas.js';
import type { DependenciasDeArmado } from '../ordenes/dependencias.js';

export const RECURSO_DE_FACTURAS = 'compras.facturas';
export const RECURSO_DE_EXCEPCIONES = 'compras.excepciones';

export interface DependenciasDeFacturas extends DependenciasDeArmado {
  facturas: RepositorioDeFacturas;
  bodegaDeFacturas: BodegaDeFacturas;
  vecinosDeLaFactura: VecinosDeLaFactura;
  politicaDeCotejo: PoliticaDeCotejo;
  ahora: () => Date;
}
