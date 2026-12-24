import type { ClaseDeRecibo } from './tipos-de-pagos-en-caja';
import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  AntecedenteDeRetencion,
  CargoParaCobrar,
  ClienteParaCobrar,
  CobroConDetalle,
  ConsultaDeCobros,
  CuentaParaDepositar,
  PaginaDeCobros,
  PreparacionDelRechazo,
  ReciboDeCobro,
  RetencionPorDescontar,
  SolicitudDeCobro,
  SolicitudDeRechazo,
} from './tipos-de-cobros';

export type * from './tipos-de-cobros';

const RUTA = '/cuentas-por-cobrar';
/** El máximo que el servidor deja pedir de una vez. */
export const LIMITE_MAXIMO = 200;

interface TerceroConCliente {
  nombreMostrar: string;
  nit: string | null;
  cliente: { id: string; activo: boolean } | null;
}

interface RetencionDeLibro {
  id: string;
  documentoId: string | null;
  referenciaDeSaldoInicial: string | null;
  regla: string;
  nombreDeLaRegla: string;
  monto: string;
  descontadaEn: string | null;
  cobroId: string | null;
}

interface PaginaDeCargos {
  elementos: CargoParaCobrar[];
  total: number;
}

/** Cobros a clientes: registrar, consultar y el recibo. Lo que se elige (clientes, cargos, cuentas) se lee de su dueño. */
export class ApiCobros {
  constructor(private readonly http: ClienteHttp) {}

  listar(consulta: ConsultaDeCobros) {
    return this.http.obtener<PaginaDeCobros>(`${RUTA}/cobros`, { ...consulta });
  }

  obtener(id: string) {
    return this.http.obtener<CobroConDetalle>(`${RUTA}/cobros/${id}`);
  }

  recibo(id: string) {
    return this.http.obtener<ReciboDeCobro>(`${RUTA}/cobros/${id}/recibo`);
  }

  registrar(solicitud: SolicitudDeCobro) {
    return this.http.crear<CobroConDetalle>(`${RUTA}/cobros`, solicitud);
  }

  /** Registra que el banco rechazó el cheque de este cobro. */
  rechazar(id: string, solicitud: SolicitudDeRechazo) {
    return this.http.crear<CobroConDetalle>(`${RUTA}/cobros/${id}/rechazar`, solicitud);
  }

  /** Si hay que preguntar que el cheque ya salió de la caja antes de registrar el rechazo. */
  prepararRechazo(id: string) {
    return this.http.obtener<PreparacionDelRechazo>(`${RUTA}/cobros/${id}/rechazo`);
  }

  /** Quita una retención ya aplicada: la factura vuelve a deberla y queda pendiente en Libro de ventas. */
  quitarRetencion(retencionAplicadaId: string, motivo: string) {
    return this.http.crear<CobroConDetalle>(`${RUTA}/retenciones-de-cobros/${retencionAplicadaId}/quitar`, { motivo });
  }

  /** La clase de recibo que viene marcada en un anticipo (según las formas de venta activas). */
  async claseSugerida(): Promise<ClaseDeRecibo | null> {
    const respuesta = await this.http.obtener<{ claseSugerida: ClaseDeRecibo | null }>(`${RUTA}/cobros/clase-sugerida`);
    return respuesta.claseSugerida;
  }

  /** Los clientes activos de la cuenta. */
  async clientes(): Promise<ClienteParaCobrar[]> {
    const terceros = await this.http.obtener<TerceroConCliente[]>('/terceros', { papel: 'cliente' });
    return terceros.flatMap(({ nombreMostrar, nit, cliente }) =>
      cliente?.activo ? [{ id: cliente.id, nombre: nombreMostrar, nit }] : [],
    );
  }

  /** Los cargos vigentes del cliente que todavía deben algo. */
  async cargosDelCliente(clienteId: string): Promise<CargoParaCobrar[]> {
    const pagina = await this.http.obtener<PaginaDeCargos>(`${RUTA}/documentos`, {
      clienteId,
      clase: 'cargo',
      conSaldo: true,
      limite: LIMITE_MAXIMO,
    });
    return pagina.elementos;
  }

  /** Las retenciones que el cliente practicó, ya informadas en Libro de ventas, y que ningún cobro descontó. */
  async retencionesDelCliente(clienteId: string): Promise<RetencionPorDescontar[]> {
    const retenciones = await this.http.obtener<RetencionDeLibro[]>('/libro-de-ventas/retenciones', {
      clienteId,
      estado: 'vigente',
    });
    return retenciones
      .filter(({ descontadaEn, cobroId }) => descontadaEn === null && cobroId === null)
      .map(({ id, documentoId, referenciaDeSaldoInicial, regla, nombreDeLaRegla, monto }) => ({
        id,
        documentoId,
        referenciaDeSaldoInicial,
        regla,
        nombreDeLaRegla,
        monto,
      }));
  }

  /** De qué saldo inicial viene cada retención ya aplicada alguna vez. */
  antecedentesDeRetenciones(clienteId: string) {
    return this.http.obtener<AntecedenteDeRetencion[]>(`${RUTA}/retenciones-de-cobros/antecedentes`, { clienteId });
  }

  /** Las cuentas bancarias donde se puede depositar (solo con Bancos activo). */
  cuentasParaDepositar() {
    return this.http.obtener<CuentaParaDepositar[]>('/bancos/cuentas-bancarias');
  }
}

export const apiCobros = new ApiCobros(clienteHttp);
