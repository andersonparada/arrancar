import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/contabilidad.contratos.js';
import '../../core/contratos/inventarios.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularOrden } from '../aplicacion/casos-uso/ordenes/anular-orden.js';
import { ConsultarParaAnotar, ProponerLote } from '../aplicacion/casos-uso/ordenes/consultar-captura.js';
import { ListarOrdenes, ObtenerOrden } from '../aplicacion/casos-uso/ordenes/consultar-ordenes.js';
import type { DependenciasDeOrdenes } from '../aplicacion/casos-uso/ordenes/dependencias-de-ordenes.js';
import { RegistrarOrden } from '../aplicacion/casos-uso/ordenes/registrar-orden.js';
import {
  AvisarCostosAlCierreContable,
  RevisarCierreDeProduccion,
} from '../aplicacion/casos-uso/ordenes/revisar-cierre.js';
import { DeshacedorDeActualizaciones } from '../aplicacion/casos-uso/costos/deshacer-actualizacion.js';
import { RegistrarDiferenciasDeCosto } from '../aplicacion/casos-uso/costos/registrar-diferencias.js';
import { PreguntaDeCostosEnConfiguracion } from '../infraestructura/pregunta-de-costos-en-configuracion.js';
import { DeshacedorDeCorrecciones } from '../aplicacion/casos-uso/correcciones/deshacer-correccion.js';
import { dependenciasDeCorrecciones } from './correcciones.js';
import { dependenciasDeCostos } from './costos.js';
import { MercadoDelLoteEnMediador } from '../infraestructura/mercado-en-mediador.js';
import { OrdenesControlador } from '../http/ordenes.controlador.js';
import { rutasOrdenes } from '../http/ordenes.rutas.js';
import { InventarioDeOrdenesEnMediador } from '../infraestructura/inventario-de-ordenes-en-mediador.js';
import { ConsultasDeOrdenesDrizzle } from '../infraestructura/persistencia/consultas-de-ordenes.drizzle.js';
import { ConsultasDeRecetasDrizzle } from '../infraestructura/persistencia/consultas-de-recetas.drizzle.js';
import { RepositorioDeOrdenesDrizzle } from '../infraestructura/persistencia/repositorio-de-ordenes.drizzle.js';
import { PoliticaDeProduccionEnConfiguracion } from '../infraestructura/politica-en-configuracion.js';

function dependenciasDeOrdenes(): DependenciasDeOrdenes {
  const { unidadDeTrabajo, auditoria, reloj, correlativos, publicadorDeEventos } = dependenciasCompartidas();
  const deCostos = dependenciasDeCostos();
  const deCorrecciones = dependenciasDeCorrecciones();
  return {
    ...{ unidadDeTrabajo, auditoria, reloj, correlativos, publicadorDeEventos },
    costos: deCostos.costos,
    fechas: deCostos.fechas,
    diferencias: new RegistrarDiferenciasDeCosto(deCostos),
    deshacedor: new DeshacedorDeActualizaciones(deCostos),
    pregunta: new PreguntaDeCostosEnConfiguracion(),
    repositorio: new RepositorioDeOrdenesDrizzle(),
    consultas: new ConsultasDeOrdenesDrizzle(),
    recetas: new ConsultasDeRecetasDrizzle(),
    inventario: new InventarioDeOrdenesEnMediador(),
    politica: new PoliticaDeProduccionEnConfiguracion(),
    mercado: new MercadoDelLoteEnMediador(),
    correcciones: deCorrecciones.correcciones,
    deCorrecciones: deCorrecciones.deCorrecciones,
    deshacedorDeCorrecciones: new DeshacedorDeCorrecciones(deCorrecciones),
  };
}

/** Raíz de composición de los lotes; además responde lo suyo al cierre de Inventarios y al de Contabilidad. */
export function rutasDeOrdenes(): FastifyPluginAsync {
  const dependencias = dependenciasDeOrdenes();
  const cierre = new RevisarCierreDeProduccion(dependencias);
  mediador.responder('produccion', 'inventarios.revisar_cierre_del_mes', ({ periodo }, operador) =>
    cierre.ejecutar(operador, periodo),
  );
  const cierreContable = new AvisarCostosAlCierreContable(dependencias);
  mediador.responder('produccion', 'contabilidad.revisar_cierre', (datos, operador) =>
    cierreContable.ejecutar(operador, datos),
  );
  return rutasOrdenes(
    new OrdenesControlador({
      listar: new ListarOrdenes(dependencias),
      obtener: new ObtenerOrden(dependencias),
      registrar: new RegistrarOrden(dependencias),
      anular: new AnularOrden(dependencias),
      paraAnotar: new ConsultarParaAnotar(dependencias),
      proponer: new ProponerLote(dependencias),
    }),
  );
}
