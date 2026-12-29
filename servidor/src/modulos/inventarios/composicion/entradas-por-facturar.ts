import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularPorFacturar } from '../aplicacion/casos-uso/entradas-por-facturar/anular-por-facturar.js';
import { CompletarPrecioDeLaEntrada } from '../aplicacion/casos-uso/entradas-por-facturar/completar-precio.js';
import { ConsultarEntradasPorFacturar } from '../aplicacion/casos-uso/entradas-por-facturar/consultar-entradas-por-facturar.js';
import type { DependenciasDeEntradasPorFacturar } from '../aplicacion/casos-uso/entradas-por-facturar/dependencias.js';
import { DevolverAntesDeLaFactura } from '../aplicacion/casos-uso/entradas-por-facturar/devolver-antes-de-la-factura.js';
import { AbrirFotoDelVale, SubirFotoDelVale } from '../aplicacion/casos-uso/entradas-por-facturar/foto-del-vale.js';
import { RegistrarEntradaPorFacturar } from '../aplicacion/casos-uso/entradas-por-facturar/registrar-entrada-por-facturar.js';
import { EntradasPorFacturarControlador } from '../http/entradas-por-facturar.controlador.js';
import { rutasEntradasPorFacturar } from '../http/entradas-por-facturar.rutas.js';
import { DatosParaEstimarEnMediador } from '../infraestructura/estimacion-en-mediador.js';
import { ConsultasDeEntradasPorFacturarDrizzle } from '../infraestructura/persistencia/consultas-de-entradas-por-facturar.drizzle.js';
import {
  PreciosAnterioresDrizzle,
  ProveedoresDeInventariosDrizzle,
} from '../infraestructura/persistencia/precios-anteriores.drizzle.js';
import { RepositorioDeEntradasPorFacturarDrizzle } from '../infraestructura/persistencia/repositorio-de-entradas-por-facturar.drizzle.js';
import { dependenciasDelKardex } from './movimientos.js';

function dependencias(): DependenciasDeEntradasPorFacturar {
  return {
    ...dependenciasDelKardex(),
    entradas: new RepositorioDeEntradasPorFacturarDrizzle(),
    consultasPorFacturar: new ConsultasDeEntradasPorFacturarDrizzle(),
    proveedores: new ProveedoresDeInventariosDrizzle(),
    precios: new PreciosAnterioresDrizzle(),
    estimacion: new DatosParaEstimarEnMediador(),
    documentosProtegidos: dependenciasCompartidas().documentos,
  };
}

/** Raíz de composición de «Me llegó». */
export function rutasDeEntradasPorFacturar() {
  const d = dependencias();
  return rutasEntradasPorFacturar(
    new EntradasPorFacturarControlador({
      registrar: new RegistrarEntradaPorFacturar(d),
      completarPrecio: new CompletarPrecioDeLaEntrada(d),
      devolver: new DevolverAntesDeLaFactura(d),
      anularEntrada: new AnularPorFacturar(d, 'entrada_por_facturar'),
      anularDevolucion: new AnularPorFacturar(d, 'devolucion_por_facturar'),
      consultar: new ConsultarEntradasPorFacturar(d),
      subirFoto: new SubirFotoDelVale(d),
      abrirFoto: new AbrirFotoDelVale(d),
    }),
  );
}
