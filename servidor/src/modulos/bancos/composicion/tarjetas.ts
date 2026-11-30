import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { rutasDelModulo } from '../../core/modulos-sistema/rutas-del-modulo.js';
import { ListarCortes, ObtenerCorte } from '../aplicacion/casos-uso/cortes/consultar-cortes.js';
import { CorregirCorte } from '../aplicacion/casos-uso/cortes/corregir-corte.js';
import { EliminarCorte } from '../aplicacion/casos-uso/cortes/eliminar-corte.js';
import { RegistrarCorte } from '../aplicacion/casos-uso/cortes/registrar-corte.js';
import { ReporteDeConsumosPorDocumentar } from '../aplicacion/casos-uso/consumos/reporte-de-consumos-por-documentar.js';
import type { FiltroDeConsumosPorDocumentar } from '../aplicacion/dto/consumo-por-documentar.dto.js';
import {
  aFilasExportadasDeConsumos,
  columnasDelReporteDeConsumos,
  type FilaExportadaDeConsumo,
} from '../http/consumos-por-documentar.http.js';
import { rutasConsumosPorDocumentar } from '../http/consumos-por-documentar.rutas.js';
import { CortesDeTarjetaControlador } from '../http/cortes-de-tarjeta.controlador.js';
import { rutasDeCortesDeTarjeta } from '../http/cortes-de-tarjeta.rutas.js';
import { ConsultasDeConsumosPorDocumentarDrizzle } from '../infraestructura/persistencia/consultas-de-consumos-por-documentar.drizzle.js';
import { ConsultasMovimientosDrizzle } from '../infraestructura/persistencia/consultas-movimientos.drizzle.js';
import { CortesDeTarjetaDrizzle } from '../infraestructura/persistencia/cortes-de-tarjeta.drizzle.js';

function rutasDeCortes() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo,
    auditoria,
    cortes: new CortesDeTarjetaDrizzle(),
    consultasMovimientos: new ConsultasMovimientosDrizzle(),
  };
  return rutasDeCortesDeTarjeta(
    new CortesDeTarjetaControlador({
      listar: new ListarCortes(dependencias),
      obtener: new ObtenerCorte(dependencias),
      registrar: new RegistrarCorte(dependencias),
      corregir: new CorregirCorte(dependencias),
      eliminar: new EliminarCorte(dependencias),
    }),
  );
}

/** Exporta el reporte con el mismo filtro que la pantalla; nunca se importa (es reporte). */
function intercambioDelReporte(reporte: ReporteDeConsumosPorDocumentar) {
  return crearIntercambio<FilaExportadaDeConsumo, never, FiltroDeConsumosPorDocumentar>({
    nombre: 'Consumos de tarjeta por documentar',
    columnas: columnasDelReporteDeConsumos,
    validar: () => ({ errores: [] }),
    listar: async (operador, filtro) => aFilasExportadasDeConsumos(await reporte.ejecutar(operador, filtro ?? {})),
    soloExportar: true,
    crear: () => {
      throw new Error('El reporte de consumos por documentar no se importa.');
    },
  });
}

function rutasDeConsumos() {
  const { unidadDeTrabajo, reloj } = dependenciasCompartidas();
  const consultas = new ConsultasDeConsumosPorDocumentarDrizzle();
  const reporte = new ReporteDeConsumosPorDocumentar({ unidadDeTrabajo, reloj, consultas });
  return rutasConsumosPorDocumentar(reporte, intercambioDelReporte(reporte));
}

/**
 * Raíz de composición de lo propio de la tarjeta de crédito en Bancos: los cortes (el estado de cuenta del emisor) y el
 * reporte de consumos por documentar. Es el único lugar donde se eligen las implementaciones concretas.
 */
export function rutasDeTarjetas() {
  return rutasDelModulo([rutasDeCortes(), rutasDeConsumos()]);
}
