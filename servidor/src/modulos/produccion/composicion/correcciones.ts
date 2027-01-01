import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AprobarCorreccion } from '../aplicacion/casos-uso/correcciones/aprobar-correccion.js';
import { AbrirBoleta, SubirBoleta } from '../aplicacion/casos-uso/correcciones/boleta-de-correccion.js';
import { ListarCorrecciones, ObtenerCorreccion } from '../aplicacion/casos-uso/correcciones/consultar-correcciones.js';
import type { DependenciasDeCorrecciones } from '../aplicacion/casos-uso/correcciones/dependencias-de-correcciones.js';
import { PedirCorreccion } from '../aplicacion/casos-uso/correcciones/pedir-correccion.js';
import { PosibilidadDeCorregir } from '../aplicacion/casos-uso/correcciones/posibilidad-de-corregir.js';
import { RechazarCorreccion, RetirarCorreccion } from '../aplicacion/casos-uso/correcciones/resolver-correccion.js';
import { RegistrarDiferenciasDeCosto } from '../aplicacion/casos-uso/costos/registrar-diferencias.js';
import { CorreccionesControlador } from '../http/correcciones.controlador.js';
import { rutasCorrecciones } from '../http/correcciones.rutas.js';
import { CorreccionesEnMediador } from '../infraestructura/correcciones-en-mediador.js';
import { InventarioDeOrdenesEnMediador } from '../infraestructura/inventario-de-ordenes-en-mediador.js';
import { ConsultasDeOrdenesDrizzle } from '../infraestructura/persistencia/consultas-de-ordenes.drizzle.js';
import { RepositorioDeCorreccionesDrizzle } from '../infraestructura/persistencia/repositorio-de-correcciones.drizzle.js';
import { PoliticaDeCorreccionesEnConfiguracion } from '../infraestructura/politica-de-correcciones-en-configuracion.js';
import { dependenciasDeCostos } from './costos.js';
import { responderReporteDeCorrecciones } from './reporte-de-correcciones.js';

export function dependenciasDeCorrecciones(): DependenciasDeCorrecciones {
  const { unidadDeTrabajo, auditoria, reloj, correlativos, publicadorDeEventos, documentos } =
    dependenciasCompartidas();
  const deCostos = dependenciasDeCostos();
  return {
    ...{ unidadDeTrabajo, auditoria, reloj, correlativos, publicadorDeEventos, documentos },
    correcciones: new RepositorioDeCorreccionesDrizzle(),
    ordenes: new ConsultasDeOrdenesDrizzle(),
    inventario: new InventarioDeOrdenesEnMediador(),
    deCorrecciones: new CorreccionesEnMediador(),
    politica: new PoliticaDeCorreccionesEnConfiguracion(),
    fechas: deCostos.fechas,
    diferencias: new RegistrarDiferenciasDeCosto(deCostos),
  };
}

/** Raíz de composición de las correcciones de peso de un lote. */
export function rutasDeCorrecciones(): FastifyPluginAsync {
  const dependencias = dependenciasDeCorrecciones();
  responderReporteDeCorrecciones();
  return rutasCorrecciones(
    new CorreccionesControlador({
      listar: new ListarCorrecciones(dependencias),
      obtener: new ObtenerCorreccion(dependencias),
      pedir: new PedirCorreccion(dependencias),
      posibilidad: new PosibilidadDeCorregir(dependencias),
      aprobar: new AprobarCorreccion(dependencias),
      rechazar: new RechazarCorreccion(dependencias),
      retirar: new RetirarCorreccion(dependencias),
      subirBoleta: new SubirBoleta(dependencias),
      abrirBoleta: new AbrirBoleta(dependencias),
    }),
  );
}
