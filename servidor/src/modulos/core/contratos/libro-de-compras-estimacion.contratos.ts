/** Lo que Inventarios pregunta al Libro de compras para estimar el costo de lo que llega sin factura («Me llegó»). */
import './mediador.contratos.js';

export interface PedidoDeDatosParaEstimar {
  /** `AAAA-MM-DD`: el día en que llegó; fija el régimen de la empresa y el IDP. */
  fecha: string;
  proveedorId: string;
  combustibles: { combustibleId: string; galones: string }[];
}

export interface DatosParaEstimarUnaCompra {
  /** Nulo si la empresa no tiene datos fiscales. */
  regimenDeLaEmpresa: string | null;
  empresaConCredito: boolean;
  /** Nulo si el proveedor no tiene datos fiscales. */
  regimenDelProveedor: string | null;
  /** Centésimas de punto: 1200 es 12 %. */
  tasaDeIva: number;
  /** En el orden en que se pidieron. */
  combustibles: { idpCentavos: number; ivaExento: boolean }[];
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    'libro-de-compras.datos_para_estimar_compra': {
      datos: PedidoDeDatosParaEstimar;
      respuesta: DatosParaEstimarUnaCompra;
    };
  }
}
