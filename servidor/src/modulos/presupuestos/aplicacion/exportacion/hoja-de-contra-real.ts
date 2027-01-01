/** El presupuesto contra lo real, puesto en hojas. Sin Excel: solo qué va en cada columna. */
import type { MedidaDeRubro } from '../../dominio/rubro.js';
import type { AvisoDelReporte, ContraRealDto, MotivoSinComparar } from '../../dominio/contra-real/salida.js';
import { filasPorMes, filasResumen, llevaPedido } from './filas-de-contra-real.js';

export type CeldaDeContraReal = string | number | null;

export interface ColumnaDeContraReal {
  titulo: string;
  tipo: 'texto' | 'monto';
  ancho: number;
}

export interface HojaDeContraReal {
  nombre: string;
  columnas: ColumnaDeContraReal[];
  filas: CeldaDeContraReal[][];
}

export interface LibroDeContraReal {
  encabezado: CeldaDeContraReal[][];
  hojas: HojaDeContraReal[];
  notas: string[];
}

export const TITULOS_DE_SECCION: Record<MedidaDeRubro, string> = {
  gasto: 'Gastos',
  compra: 'Compras para bodega',
  inversion: 'Inversiones',
  ingreso: 'Ingresos esperados',
  solo_dinero: 'Solo dinero',
};

export const MOTIVOS: Record<MotivoSinComparar, string> = {
  solo_dinero: 'Es solo dinero: no se compara.',
  sin_contabilidad: 'No hay de dónde tomar lo recibido.',
  sin_cuenta: 'Falta decir en qué cuenta se anota (en Rubros).',
  sin_concepto: 'Falta decir qué conceptos son de este rubro (en Rubros).',
  sin_fuente: 'No hay de dónde tomar lo real.',
};

const AVISOS: Record<AvisoDelReporte, string> = {
  sin_contabilidad: 'Lo gastado sale de las compras anotadas. Los ingresos no se comparan.',
  gasto_del_libro_por_aprobacion: 'Lo gastado sale de las compras anotadas, como cuando se aprobó el presupuesto.',
  compras_sin_documento: 'Si compró sin factura y no lo anotó como Recibo, aquí no aparece.',
  incluye_compras_de_siembras: 'Incluye compras asignadas a siembras.',
  jornales_de_siembra_aparte: 'Los insumos y jornales de las siembras no están en Gastos: van en «Siembras».',
  pedido_con_provision:
    'Si anotó a mano una provisión de un servicio que tiene orden de compra, sale dos veces hasta que la revierta.',
  pedido_sin_precio: 'Hay cosas pedidas sin precio ni estimado: no se pudieron sumar a lo pedido.',
  entregas_sin_precio: 'Hay entregas anotadas sin precio: no se pudieron sumar.',
  posible_repetido:
    'Hay facturas sin ligar de proveedores con algo pendiente: podrían contarse dos veces. Líguelas a su orden o entrega.',
};

const texto = (titulo: string, ancho: number): ColumnaDeContraReal => ({ titulo, tipo: 'texto', ancho });
const monto = (titulo: string): ColumnaDeContraReal => ({ titulo, tipo: 'monto', ancho: 18 });

/** «Pedido» solo sale con Órdenes de compra. */
const columnaDePedido = (conPedido: boolean) => (conPedido ? [monto('Pedido')] : []);

const columnasDelResumen = (conPedido: boolean) => [
  ...[texto('Sección', 22), texto('Rubro', 28), texto('Grupo', 18)],
  ...[monto('Al aprobar'), monto('Presupuestado'), monto('Gastado o recibido')],
  ...[monto('Sin contabilizar'), ...columnaDePedido(conPedido), monto('Disponible o falta')],
  ...[monto('Ajustes de cierre'), monto('Traído al iniciar'), texto('Observación', 60)],
];

const columnasPorMes = (conPedido: boolean) => [
  ...[texto('Sección', 22), texto('Rubro', 28), texto('Mes', 24)],
  ...[monto('Presupuestado'), monto('Gastado o recibido'), ...columnaDePedido(conPedido)],
];

const notasDe = ({ avisos, notasDeComprasAnteriores }: ContraRealDto): string[] => [
  ...avisos.map((aviso) => AVISOS[aviso]),
  ...Object.entries(notasDeComprasAnteriores)
    .filter(([, valor]) => Number(valor) !== 0)
    .map(
      ([medida, valor]) =>
        `${TITULOS_DE_SECCION[medida as MedidaDeRubro]}: notas de crédito de compras anteriores por Q${valor}. ` +
        'No liberan presupuesto.',
    ),
];

export interface DatosDelLibro {
  empresa: { nombre: string; nit: string | null };
  presupuesto: string;
  reporte: ContraRealDto;
  generado: string;
}

/** Dos hojas: el total de cada rubro y lo de cada mes. */
export function libroDeContraReal({ empresa, presupuesto, reporte, generado }: DatosDelLibro): LibroDeContraReal {
  const { meses } = reporte;
  const conPedido = llevaPedido(reporte);
  return {
    encabezado: [
      [empresa.nombre],
      ['NIT', empresa.nit ?? 'Sin NIT'],
      ['Reporte', 'Presupuestado y gastado'],
      ['Presupuesto', presupuesto],
      ['Meses', `${meses[0]?.slice(0, 7)} a ${meses.at(-1)?.slice(0, 7)}`],
      ['Generado el', generado],
    ],
    hojas: [
      { nombre: 'Resumen', columnas: columnasDelResumen(conPedido), filas: filasResumen(reporte) },
      { nombre: 'Por mes', columnas: columnasPorMes(conPedido), filas: filasPorMes(reporte) },
    ],
    notas: notasDe(reporte),
  };
}
