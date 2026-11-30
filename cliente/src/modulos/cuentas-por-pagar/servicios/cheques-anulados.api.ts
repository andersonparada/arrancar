import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  BandejaDeChequesAnulados,
  DecisionDeCheque,
  PagoSustitutoPosible,
  PeticionDeDescarte,
  PeticionDeReconocer,
  ProveedorElegible,
} from './tipos-de-cheques-anulados';

const RUTA = '/cuentas-por-pagar/cheques-de-apertura-anulados';

interface TerceroConProveedor {
  nombreMostrar: string;
  proveedor: { id: string; activo: boolean } | null;
}

/** La bandeja de cheques de apertura anulados: ver, reconocer la deuda, descartarla o deshacer la decisión. */
export class ApiChequesAnulados {
  constructor(private readonly http: ClienteHttp) {}

  listar(estado: 'pendientes' | 'decididos') {
    return this.http.obtener<BandejaDeChequesAnulados>(RUTA, { estado });
  }

  pagosSustitutos(movimientoId: string) {
    return this.http.obtener<PagoSustitutoPosible[]>(`${RUTA}/${movimientoId}/pagos-sustitutos`);
  }

  reconocer(movimientoId: string, pedido: PeticionDeReconocer) {
    return this.http.crear<DecisionDeCheque>(`${RUTA}/${movimientoId}/reconocer`, pedido);
  }

  descartar(movimientoId: string, pedido: PeticionDeDescarte) {
    return this.http.crear<DecisionDeCheque>(`${RUTA}/${movimientoId}/descartar`, pedido);
  }

  deshacer(movimientoId: string, motivo: string) {
    return this.http.crear<void>(`${RUTA}/${movimientoId}/deshacer`, { motivo });
  }

  /** Los proveedores de la cuenta (el cargo se crea a nombre de uno que ya exista). */
  async listarProveedores(): Promise<ProveedorElegible[]> {
    const terceros = await this.http.obtener<TerceroConProveedor[]>('/terceros', { papel: 'proveedor' });
    return terceros.flatMap(({ nombreMostrar, proveedor }) =>
      proveedor ? [{ id: proveedor.id, nombre: nombreMostrar, activo: proveedor.activo }] : [],
    );
  }
}

export const apiChequesAnulados = new ApiChequesAnulados(clienteHttp);
