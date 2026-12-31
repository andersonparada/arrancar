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
import { guardiaDeCierres } from '../aplicacion/kardex/guardia-de-cierres.js';
import { DatosParaEstimarEnMediador } from '../infraestructura/estimacion-en-mediador.js';
import { ConsultasDeEntradasPorFacturarDrizzle } from '../infraestructura/persistencia/consultas-de-entradas-por-facturar.drizzle.js';
import {
  PreciosAnterioresDrizzle,
  ProveedoresDeInventariosDrizzle,
} from '../infraestructura/persistencia/precios-anteriores.drizzle.js';
import { RepositorioDeEntradasPorFacturarDrizzle } from '../infraestructura/persistencia/repositorio-de-entradas-por-facturar.drizzle.js';
import { BajasPorFacturarDrizzle } from '../infraestructura/persistencia/bajas-por-facturar.drizzle.js';
import { ConsultasDeRecepcionesDrizzle } from '../infraestructura/persistencia/consultas-de-recepciones.drizzle.js';
import { LigasPorFacturarDrizzle } from '../infraestructura/persistencia/ligas-por-facturar.drizzle.js';
import { AlmacenDeLotesDrizzle } from '../infraestructura/persistencia/almacen-de-lotes.drizzle.js';
import { dependenciasDelKardex } from './movimientos.js';

export function dependenciasDeEntradasPorFacturar(): DependenciasDeEntradasPorFacturar {
  const kardex = dependenciasDelKardex();
  return {
    ...kardex,
    guardiaDeCierres: guardiaDeCierres(kardex),
    entradas: new RepositorioDeEntradasPorFacturarDrizzle(),
    consultasPorFacturar: new ConsultasDeEntradasPorFacturarDrizzle(),
    proveedores: new ProveedoresDeInventariosDrizzle(),
    precios: new PreciosAnterioresDrizzle(),
    estimacion: new DatosParaEstimarEnMediador(),
    documentosProtegidos: dependenciasCompartidas().documentos,
    lotes: new AlmacenDeLotesDrizzle(),
  };
}

const OTRA_SALIDA_DE_UNA_DEVOLUCION =
  'Si la mercadería regresó, anótela como una entrada nueva con fecha de un mes abierto.';

/** Raíz de composición de «Me llegó». */
export function rutasDeEntradasPorFacturar() {
  const d = dependenciasDeEntradasPorFacturar();
  const paraAnular = {
    ...d,
    ligas: new LigasPorFacturarDrizzle(),
    bajas: new BajasPorFacturarDrizzle(),
    recepciones: new ConsultasDeRecepcionesDrizzle(),
  };
  return rutasEntradasPorFacturar(
    new EntradasPorFacturarControlador({
      registrar: new RegistrarEntradaPorFacturar(d),
      completarPrecio: new CompletarPrecioDeLaEntrada(d),
      devolver: new DevolverAntesDeLaFactura(d),
      anularEntrada: new AnularPorFacturar(paraAnular, 'entrada_por_facturar'),
      anularDevolucion: new AnularPorFacturar(
        { ...paraAnular, guardiaDeCierres: guardiaDeCierres(d, OTRA_SALIDA_DE_UNA_DEVOLUCION) },
        'devolucion_por_facturar',
      ),
      consultar: new ConsultarEntradasPorFacturar(d),
      subirFoto: new SubirFotoDelVale(d),
      abrirFoto: new AbrirFotoDelVale(d),
    }),
  );
}
