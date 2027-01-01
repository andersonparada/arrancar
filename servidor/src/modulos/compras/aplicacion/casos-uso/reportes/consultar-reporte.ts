import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { reporteDeDiferencias } from '../../../dominio/reportes/diferencias.js';
import { reporteDeOrdenes } from '../../../dominio/reportes/ordenes.js';
import { reporteSinFactura } from '../../../dominio/reportes/sin-factura.js';
import { reporteSinOrden } from '../../../dominio/reportes/sin-orden.js';
import type { ClaveDeReporte, FiltroDeReporte, ReporteDeCompras } from '../../dto/reporte.dto.js';
import type { ConsultasDeReportes } from '../../puertos/reportes.js';

export interface DependenciasDeReportes {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeReportes;
  reloj: Reloj;
}

export interface PedidoDeReporte {
  reporte: ClaveDeReporte;
  filtro: FiltroDeReporte;
  conPrecios: boolean;
}

interface Armado {
  pedido: PedidoDeReporte;
  hoy: string;
}

type Contenido = Pick<ReporteDeCompras, 'columnas' | 'filas' | 'periodo'> & { recortado: boolean };

const RECORTADO = 'Hay más de lo que cabe en el reporte: escoja menos fechas.';

const NOTAS: Record<ClaveDeReporte, { titulo: string; notas: string[] }> = {
  ordenes: {
    titulo: 'Pedido, recibido y facturado',
    notas: ['Solo órdenes enviadas. Las anuladas no salen.'],
  },
  'sin-factura': {
    titulo: 'Recibido sin factura (servicios y gastos)',
    notas: ['Lo que entró a bodega sin factura se ve en los reportes de Inventarios.'],
  },
  diferencias: {
    titulo: 'Diferencias aceptadas',
    notas: ['Solo las que siguen en pie: al desligar la factura, dejan de contar.'],
  },
  'sin-orden': {
    titulo: 'Compras sin orden',
    notas: ['Facturas, recibos y facturas especiales del Libro de compras, por fecha de emisión.'],
  },
};

const inicioDelMes = (hoy: string) => `${hoy.slice(0, 7)}-01`;

export class ConsultarReporteDeCompras {
  private readonly armar: Record<ClaveDeReporte, (armado: Armado) => Promise<Contenido>> = {
    ordenes: (armado) => this.ordenes(armado),
    'sin-factura': (armado) => this.sinFactura(armado),
    diferencias: (armado) => this.diferencias(armado),
    'sin-orden': (armado) => this.sinOrden(armado),
  };

  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** Uno de los reportes de órdenes; los montos solo salen para quien ve precios. */
  ejecutar(operador: Operador, pedido: PedidoDeReporte): Promise<ReporteDeCompras> {
    const { unidadDeTrabajo, reloj } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const { recortado, ...contenido } = await this.armar[pedido.reporte]({ pedido, hoy });
      const { titulo, notas } = NOTAS[pedido.reporte];
      return { titulo, notas: recortado ? [...notas, RECORTADO] : notas, ...contenido };
    });
  }

  private async ordenes({ pedido, hoy }: Armado): Promise<Contenido> {
    const { cuales } = pedido.filtro;
    // Lo pendiente y lo atrasado es a hoy: las fechas solo acotan «todas».
    const todas = cuales === 'todas';
    const desde = todas ? (pedido.filtro.desde ?? inicioDelMes(hoy)) : null;
    const hasta = todas ? (pedido.filtro.hasta ?? hoy) : null;
    const leidas = await this.dependencias.consultas.lineas({ conCerradas: todas, desde, hasta });
    const armado = reporteDeOrdenes(leidas.lineas, { cuales, hoy, conPrecios: pedido.conPrecios });
    return { ...armado, periodo: { desde, hasta: hasta ?? hoy }, recortado: leidas.recortado };
  }

  private async sinFactura({ pedido, hoy }: Armado): Promise<Contenido> {
    const leidas = await this.dependencias.consultas.lineas({ conCerradas: true, desde: null, hasta: null });
    const armado = reporteSinFactura(leidas.lineas, { hoy, conPrecios: pedido.conPrecios });
    return { ...armado, periodo: { desde: null, hasta: hoy }, recortado: leidas.recortado };
  }

  private async diferencias({ pedido, hoy }: Armado): Promise<Contenido> {
    const periodo = { desde: pedido.filtro.desde ?? inicioDelMes(hoy), hasta: pedido.filtro.hasta ?? hoy };
    const armado = reporteDeDiferencias(await this.dependencias.consultas.diferencias(periodo), pedido.conPrecios);
    return { ...armado, periodo, recortado: false };
  }

  private async sinOrden({ pedido, hoy }: Armado): Promise<Contenido> {
    const periodo = { desde: pedido.filtro.desde ?? inicioDelMes(hoy), hasta: pedido.filtro.hasta ?? hoy };
    const { documentos, recortado } = await this.dependencias.consultas.sinOrden(periodo);
    return { ...reporteSinOrden(documentos, pedido.conPrecios), periodo, recortado };
  }
}
