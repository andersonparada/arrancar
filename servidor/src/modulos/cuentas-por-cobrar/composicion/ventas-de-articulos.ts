import type { FastifyPluginAsync } from 'fastify';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import '../../core/contratos/produccion-reportes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ventasPorArticulo } from '../dominio/reportes-de-ventas/por-articulo.js';
import {
  componentesDevueltos,
  lineasDevueltas,
} from '../infraestructura/persistencia/reportes-de-ventas/devoluciones.consulta.js';
import {
  componentesEntregados,
  lineasEntregadas,
} from '../infraestructura/persistencia/reportes-de-ventas/lineas.consulta.js';

/** Las tasas son de la ley y las define Libro de compras; la del pequeño contribuyente es la misma que se le retiene. */
const tasa = ({ cuentaId, empresaId }: Operador, clave: string) =>
  configuracion.lector.obtener<number>(clave, { cuentaId, empresaId });

async function deArticulos(operador: Operador, datos: { desde: string; hasta: string; articuloIds: string[] }) {
  const filtro = {
    ...{ desde: datos.desde, hasta: datos.hasta },
    tasaDeIva: String(await tasa(operador, 'libro-de-compras.iva.tasa')),
  };
  const tasaDePequeno = await tasa(operador, 'libro-de-compras.retenciones_iva.pequeno_contribuyente');
  const sueltas = [...(await lineasEntregadas(filtro)), ...(await lineasDevueltas(filtro))];
  const enCombos = [...(await componentesEntregados(filtro)), ...(await componentesDevueltos(filtro))];
  return ventasPorArticulo({ sueltas, enCombos }, { articuloIds: datos.articuloIds, tasaDePequeno });
}

/** Raíz de composición de la respuesta a Producción: lo vendido de sus artículos; sin rutas propias. */
export function respuestaDeVentasDeArticulos(): FastifyPluginAsync {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  mediador.responder('cuentas-por-cobrar', 'produccion.ventas_de_articulos', (datos, operador) =>
    unidadDeTrabajo.ejecutar(operador, () => deArticulos(operador, datos)),
  );
  return async () => {};
}
