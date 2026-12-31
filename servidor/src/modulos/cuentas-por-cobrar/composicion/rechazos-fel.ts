import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DependenciasDeDescartes } from '../aplicacion/casos-uso/rechazos-fel/dependencias.js';
import { DescartarNotaDeDevolucion } from '../aplicacion/casos-uso/rechazos-fel/descartar-nota-de-devolucion.js';
import { DescartarNotaDeVenta } from '../aplicacion/casos-uso/rechazos-fel/descartar-nota-de-venta.js';
import { EntenderAnulacionRechazada } from '../aplicacion/casos-uso/rechazos-fel/entender-anulacion-rechazada.js';
import { rutasDeRechazosFel } from '../http/rechazos-fel.rutas.js';
import { AnulacionesDelCertificadorEnMediador } from '../infraestructura/anulaciones-del-certificador-en-mediador.js';
import { FacturasDeLasNotasEnMediador } from '../infraestructura/facturas-de-las-notas-en-mediador.js';
import {
  FacturasDeVentasEnMediador,
  SolicitudesDeNotasEnMediador,
} from '../infraestructura/facturas-de-ventas-en-mediador.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { NotasDeVentaDrizzle } from '../infraestructura/persistencia/notas-de-venta.drizzle.js';
import { TramitesFelDrizzle } from '../infraestructura/persistencia/tramites-fel.drizzle.js';
import { VentasConCertificadorLeidasDrizzle } from '../infraestructura/persistencia/ventas-con-certificador-leidas.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

function dependencias(): DependenciasDeDescartes {
  return {
    guardia: guardiaDeFunciones(),
    auditoria: dependenciasCompartidas().auditoria,
    modulos: new ModulosDeLaCertificacionEnRegistro(),
    ventas: new VentasConCertificadorLeidasDrizzle(),
    notas: new NotasDeVentaDrizzle(),
    facturasDeLasNotas: new FacturasDeLasNotasEnMediador(),
    tramites: new TramitesFelDrizzle(),
    notasDeDevolucion: new SolicitudesDeNotasEnMediador(),
    facturas: new FacturasDeVentasEnMediador(),
    anulaciones: new AnulacionesDelCertificadorEnMediador(),
  };
}

/** Raíz de composición de lo que se hace con las notas y anulaciones rechazadas. */
export function rutasDeRechazosFelComponidas(): FastifyPluginAsync {
  const todo = dependencias();
  return rutasDeRechazosFel({
    nota: new DescartarNotaDeVenta(todo),
    devolucion: new DescartarNotaDeDevolucion(todo),
    anulacion: new EntenderAnulacionRechazada(todo),
  });
}
