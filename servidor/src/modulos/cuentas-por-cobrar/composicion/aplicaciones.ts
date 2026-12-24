import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import type {
  DependenciasDeAplicar,
  DependenciasDeQuitar,
} from '../aplicacion/apoyo/aplicaciones/dependencias-de-aplicaciones.js';
import { AplicarAbono } from '../aplicacion/casos-uso/aplicaciones/aplicar-abono.js';
import {
  ListarAplicacionesDeDocumento,
  ObtenerSaldosDelCliente,
} from '../aplicacion/casos-uso/aplicaciones/leer-aplicaciones-y-saldos.js';
import { QuitarAplicacionDeAbono } from '../aplicacion/casos-uso/aplicaciones/quitar-aplicacion-de-abono.js';
import { AplicacionesControlador } from '../http/aplicaciones.controlador.js';
import { rutasDeAplicaciones } from '../http/aplicaciones.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { LibroDeVentasEnMediador } from '../infraestructura/libro-de-ventas-en-mediador.js';
import { ConsultasDeAplicacionesDrizzle } from '../infraestructura/persistencia/consultas-de-aplicaciones.drizzle.js';
import { CabidaDeMovimientosDrizzle } from '../infraestructura/persistencia/cabida-de-movimientos.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { LiberacionesDeSaldoDrizzle } from '../infraestructura/persistencia/liberaciones-de-saldo.drizzle.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { RepositorioDeAplicacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-aplicaciones.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { SaldosAlCorteDrizzle } from '../infraestructura/persistencia/saldos-al-corte.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** Aplicar un abono a mano: además lee la carga inicial y desde cuándo quedó libre el dinero, por la fecha mínima. */
function aplicarAbono(
  comunes: Omit<DependenciasDeAplicar, 'consultas' | 'cargaInicial' | 'liberaciones' | 'cabida'>,
): AplicarAbono {
  return new AplicarAbono({
    ...comunes,
    consultas: new ConsultasDeDocumentosDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    liberaciones: new LiberacionesDeSaldoDrizzle(),
    cabida: new CabidaDeMovimientosDrizzle(),
  });
}

function quitarAplicacion(comunes: Omit<DependenciasDeQuitar, 'cargaInicial'>) {
  return new QuitarAplicacionDeAbono({ ...comunes, cargaInicial: new CargaInicialEnMediador() });
}

/**
 * Raíz de composición de las aplicaciones de abonos y de los saldos derivados de un cliente: aplicar un abono a mano,
 * quitar una aplicación, ver las aplicaciones de un documento y los saldos a hoy o a una fecha de corte.
 */
export function rutasDeAplicacionesComponidas(): FastifyPluginAsync {
  const guardia = guardiaDeFunciones();
  const { auditoria, reloj } = dependenciasCompartidas();
  const documentos = new RepositorioDeDocumentosDrizzle();
  const aplicaciones = new RepositorioDeAplicacionesDrizzle();
  const libro = new LibroDeVentasEnMediador();
  const paraLeer = {
    guardia,
    documentos,
    aplicaciones: new ConsultasDeAplicacionesDrizzle(),
    saldos: new SaldosAlCorteDrizzle(),
    reloj,
  };
  const movimientos = new MovimientosDeDocumentosDrizzle();
  const aplicar = aplicarAbono({ guardia, documentos, aplicaciones, libro, reloj });
  return rutasDeAplicaciones(
    new AplicacionesControlador({
      aplicar,
      quitar: quitarAplicacion({ guardia, documentos, aplicaciones, movimientos, libro, auditoria, reloj }),
      listar: new ListarAplicacionesDeDocumento(paraLeer),
      saldos: new ObtenerSaldosDelCliente(paraLeer),
    }),
  );
}
