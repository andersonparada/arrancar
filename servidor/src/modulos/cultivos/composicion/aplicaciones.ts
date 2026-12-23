import '../../core/contratos/cultivos.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularAplicacion } from '../aplicacion/casos-uso/aplicaciones/anular-aplicacion.js';
import { AtenderRecalculoDeInsumos } from '../aplicacion/casos-uso/aplicaciones/atender-recalculo-de-insumos.js';
import type { DependenciasDeAplicaciones } from '../aplicacion/casos-uso/aplicaciones/dependencias-de-aplicaciones.js';
import { ListarAplicaciones } from '../aplicacion/casos-uso/aplicaciones/listar-aplicaciones.js';
import { ObtenerAplicacion } from '../aplicacion/casos-uso/aplicaciones/obtener-aplicacion.js';
import { RegistradorDeRecalculos } from '../aplicacion/casos-uso/aplicaciones/registrador-de-recalculos.js';
import { RegistrarAplicacion } from '../aplicacion/casos-uso/aplicaciones/registrar-aplicacion.js';
import { AplicacionesControlador } from '../http/aplicaciones.controlador.js';
import { rutasAplicaciones } from '../http/aplicaciones.rutas.js';
import { FechaDeInicioEnMediador } from '../infraestructura/fecha-de-inicio-en-mediador.js';
import { FechasAbiertasEnContabilidadEInventarios } from '../infraestructura/fechas-abiertas.js';
import { InventarioEnMediador } from '../infraestructura/inventario-en-mediador.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { ConsultasDeAplicacionesDrizzle } from '../infraestructura/persistencia/consultas-de-aplicaciones.drizzle.js';
import { RecalculosDeInsumosDrizzle } from '../infraestructura/persistencia/recalculos-de-insumos.drizzle.js';
import { ReferenciasDeAplicacionesDrizzle } from '../infraestructura/persistencia/referencias-de-aplicaciones.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDeAplicacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-aplicaciones.drizzle.js';

function dependenciasDeAplicaciones(): DependenciasDeAplicaciones {
  const { unidadDeTrabajo, auditoria, reloj, correlativos, publicadorDeEventos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    correlativos,
    publicadorDeEventos,
    ciclos: new RepositorioCiclosDrizzle(),
    repositorio: new RepositorioDeAplicacionesDrizzle(),
    consultas: new ConsultasDeAplicacionesDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    referencias: new ReferenciasDeAplicacionesDrizzle(),
    inventario: new InventarioEnMediador(),
    fechaDeInicio: new FechaDeInicioEnMediador(),
    recalculos: new RecalculosDeInsumosDrizzle(),
    fechas: new FechasAbiertasEnContabilidadEInventarios(),
  };
}

/**
 * Cultivos escucha `core.eventos_registrados` para tomar los cambios de costo de las salidas de sus aplicaciones
 * **dentro** de la transacción de quien los causó: el recálculo no se pierde.
 */
function escucharRecalculos(dependencias: DependenciasDeAplicaciones): void {
  const atender = new AtenderRecalculoDeInsumos(new RegistradorDeRecalculos(dependencias));
  mediador.escuchar('cultivos', 'core.eventos_registrados', (aviso, operador) =>
    atender.ejecutar(operador, aviso.eventos),
  );
}

/** Raíz de composición de las aplicaciones: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeAplicaciones() {
  const dependencias = dependenciasDeAplicaciones();
  escucharRecalculos(dependencias);
  return rutasAplicaciones(
    new AplicacionesControlador({
      listar: new ListarAplicaciones(dependencias),
      obtener: new ObtenerAplicacion(dependencias),
      registrar: new RegistrarAplicacion(dependencias),
      anular: new AnularAplicacion(dependencias),
    }),
  );
}
