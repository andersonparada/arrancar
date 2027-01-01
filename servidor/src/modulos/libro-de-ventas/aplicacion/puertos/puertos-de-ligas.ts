import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  BusquedaDeVentasPorLigar,
  LigaPreparada,
  PeticionDeLiga,
  VentasPorLigar,
} from '../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';

export interface DatosDeLaLigaPorGuardar {
  documentoId: string;
  ventaIds: string[];
  fecha: string;
  /** «A-123» y su total, para la auditoría. */
  factura: string;
  totalCentavos: number;
}

/** Las ventas anotadas sin factura, que son de Cuentas por cobrar. */
export interface VentasAnotadas {
  /** Con Cuentas por cobrar apagado no se pregunta ni se liga. */
  activo(operador: Operador): Promise<boolean>;
  buscar(operador: Operador, busqueda: BusquedaDeVentasPorLigar): Promise<VentasPorLigar>;
  preparar(operador: Operador, peticion: PeticionDeLiga): Promise<LigaPreparada>;
  guardar(operador: Operador, datos: DatosDeLaLigaPorGuardar): Promise<void>;
}
