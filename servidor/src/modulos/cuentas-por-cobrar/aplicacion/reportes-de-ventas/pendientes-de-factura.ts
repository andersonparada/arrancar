import { armarPendientesDeFactura } from '../../dominio/reportes-de-ventas/pendientes-de-factura/armar.js';
import type {
  ConsultasDePendientesDeFactura,
  ContabilidadDeVentasSinFactura,
} from '../puertos/puertos-de-pendientes-de-factura.js';
import { RECURSO_DE_CAJAS } from '../ve-todas-las-cajas.js';
import type { DefinicionDeReporte, PedidoDeReporte } from './definicion-de-reporte.js';

interface Dependencias {
  consultas: ConsultasDePendientesDeFactura;
  contabilidad: ContabilidadDeVentasSinFactura;
}

/** Las facturas del día suman varias cajas: solo las ve quien ve todas, y solo con el Libro de ventas encendido. */
async function delDia(consultas: ConsultasDePendientesDeFactura, hasta: string) {
  return {
    facturas: await consultas.facturasDelDia(hasta),
    facturadoCentavos: await consultas.facturadoDelMes(hasta),
  };
}

async function datosDe({ consultas, contabilidad }: Dependencias, pedido: PedidoDeReporte) {
  const { operador, rango, estaEncendido } = pedido;
  const { hasta } = rango;
  const verTodas = (operador.recursosAlcanceTotal ?? []).includes(RECURSO_DE_CAJAS);
  const conLibro = await estaEncendido('libro-de-ventas');
  return {
    ...{ hasta, verTodas, conLibro },
    ventas: await consultas.ventas(hasta),
    contabilidad: await contabilidad.leer(operador),
    regimenIva: await consultas.regimenIva(operador, hasta),
    delDia: verTodas && conLibro ? await delDia(consultas, hasta) : null,
  };
}

/** D3: lo entregado que todavía no tiene factura y las facturas del día que no suman igual que sus ventas. */
export function reportesDePendientesDeFactura(dependencias: Dependencias): DefinicionDeReporte[] {
  return [
    {
      ruta: 'ventas-pendientes-de-factura',
      titulo: 'Ventas pendientes de factura',
      periodo: 'al-corte',
      permiso: 'reportes-de-ventas.ver-control',
      armar: async (pedido) => armarPendientesDeFactura(await datosDe(dependencias, pedido)),
    },
  ];
}
