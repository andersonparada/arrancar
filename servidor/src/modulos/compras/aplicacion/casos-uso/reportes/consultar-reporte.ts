import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { reporteDeDiferencias } from '../../../dominio/reportes/diferencias.js';
import { reporteDeOrdenes } from '../../../dominio/reportes/ordenes.js';
import { reporteSinFactura } from '../../../dominio/reportes/sin-factura.js';
import { reporteSinOrden } from '../../../dominio/reportes/sin-orden.js';
import type { ClaveDeReporte, CualesOrdenes, FiltroDeReporte, ReporteDeCompras } from '../../dto/reporte.dto.js';
import type { ConsultasDeReportes } from '../../puertos/reportes.js';

export interface DependenciasDeReportes {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeReportes;
  reloj: Reloj;
  modulosActivos: ModulosActivosDeLaCuenta;
}

export interface PedidoDeReporte {
  reporte: ClaveDeReporte;
  filtro: FiltroDeReporte;
  conPrecios: boolean;
}

interface Armado {
  operador: Operador;
  pedido: PedidoDeReporte;
  hoy: string;
}

type Contenido = Pick<ReporteDeCompras, 'columnas' | 'filas' | 'periodo'> & {
  recortado: boolean;
  /** Cuando dependen de lo escogido o de los módulos de la cuenta. */
  titulo?: string;
  notas?: string[];
};

const RECORTADO = 'Hay más de lo que cabe en el reporte: solo se tomó lo más reciente.';

/** El papel y el Excel deben decir qué parte de las órdenes traen. */
const TITULOS_DE_ORDENES: Record<CualesOrdenes, string> = {
  pendientes: 'Pedido, recibido y facturado: lo que falta por llegar',
  atrasadas: 'Pedido, recibido y facturado: lo atrasado',
  todas: 'Pedido, recibido y facturado',
};

const NOTA_DE_BODEGA = 'Lo que entró a bodega sin factura se ve en los reportes de Inventarios.';

const NOTAS: Record<ClaveDeReporte, { titulo: string; notas: string[] }> = {
  ordenes: {
    titulo: 'Pedido, recibido y facturado',
    notas: ['Solo órdenes enviadas. Las anuladas no salen.'],
  },
  'sin-factura': { titulo: 'Recibido sin factura', notas: [] },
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
      const armado = await this.armar[pedido.reporte]({ operador, pedido, hoy });
      const { recortado, titulo, notas, ...contenido } = { ...NOTAS[pedido.reporte], ...armado };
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
    const titulo = TITULOS_DE_ORDENES[cuales];
    return { ...armado, titulo, periodo: { desde, hasta: hasta ?? hoy }, recortado: leidas.recortado };
  }

  /** Con Inventarios, lo de bodega ya lo dicen sus reportes; sin él, sale aquí y no se le nombra. */
  private async sinFactura({ operador, pedido, hoy }: Armado): Promise<Contenido> {
    const { consultas, modulosActivos } = this.dependencias;
    const bodegaAparte = (await modulosActivos.activosPara(operador.cuentaId)).has('inventarios');
    const leidas = await consultas.lineas({ conCerradas: true, desde: null, hasta: null });
    const armado = reporteSinFactura(leidas.lineas, { hoy, conPrecios: pedido.conPrecios, bodegaAparte });
    const notas = bodegaAparte ? [NOTA_DE_BODEGA] : [];
    return { ...armado, notas, periodo: { desde: null, hasta: hoy }, recortado: leidas.recortado };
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
