import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { AplicarAbono } from '../aplicacion/casos-uso/aplicaciones/aplicar-abono.js';
import {
  ListarAplicacionesDeDocumento,
  ObtenerSaldosDelCliente,
} from '../aplicacion/casos-uso/aplicaciones/leer-aplicaciones-y-saldos.js';
import { QuitarAplicacionDeAbono } from '../aplicacion/casos-uso/aplicaciones/quitar-aplicacion-de-abono.js';
import { AplicacionesControlador } from '../http/aplicaciones.controlador.js';
import { rutasDeAplicaciones } from '../http/aplicaciones.rutas.js';
import { LibroDeVentasEnMediador } from '../infraestructura/libro-de-ventas-en-mediador.js';
import { ConsultasDeAplicacionesDrizzle } from '../infraestructura/persistencia/consultas-de-aplicaciones.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { LiberacionesDeSaldoDrizzle } from '../infraestructura/persistencia/liberaciones-de-saldo.drizzle.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { RepositorioDeAplicacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-aplicaciones.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { SaldosAlCorteDrizzle } from '../infraestructura/persistencia/saldos-al-corte.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** Lo que comparten aplicar, quitar y leer las aplicaciones de abonos. */
function piezas() {
  const { auditoria, reloj } = dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(),
    auditoria,
    reloj,
    documentos: new RepositorioDeDocumentosDrizzle(),
    aplicaciones: new RepositorioDeAplicacionesDrizzle(),
    libro: new LibroDeVentasEnMediador(),
    movimientos: new MovimientosDeDocumentosDrizzle(),
    consultas: new ConsultasDeDocumentosDrizzle(),
    liberaciones: new LiberacionesDeSaldoDrizzle(),
  };
}

/**
 * Raíz de composición de las aplicaciones de abonos y de los saldos derivados de un cliente: aplicar un abono a mano,
 * quitar una aplicación, ver las aplicaciones de un documento y los saldos a hoy o a una fecha de corte.
 */
export function rutasDeAplicacionesComponidas(): FastifyPluginAsync {
  const comunes = piezas();
  const { guardia, documentos, reloj } = comunes;
  const paraLeer = {
    guardia,
    documentos,
    aplicaciones: new ConsultasDeAplicacionesDrizzle(),
    saldos: new SaldosAlCorteDrizzle(),
    reloj,
  };
  return rutasDeAplicaciones(
    new AplicacionesControlador({
      aplicar: new AplicarAbono(comunes),
      quitar: new QuitarAplicacionDeAbono(comunes),
      listar: new ListarAplicacionesDeDocumento(paraLeer),
      saldos: new ObtenerSaldosDelCliente(paraLeer),
    }),
  );
}
