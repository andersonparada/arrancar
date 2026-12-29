import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/core.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AtenderCambiosDeCosto } from '../aplicacion/casos-uso/costos/atender-cambios-de-costo.js';
import { ConsultarCostos } from '../aplicacion/casos-uso/costos/consultar-costos.js';
import type { DependenciasDeCostos } from '../aplicacion/casos-uso/costos/dependencias-de-costos.js';
import { DeshacerActualizacion } from '../aplicacion/casos-uso/costos/deshacer-actualizacion.js';
import { PonerAlDiaLosCostos } from '../aplicacion/casos-uso/costos/poner-al-dia.js';
import { RegistrarDiferenciasDeCosto } from '../aplicacion/casos-uso/costos/registrar-diferencias.js';
import { rutasCostos } from '../http/costos.rutas.js';
import { FechasAbiertasDeProduccion } from '../infraestructura/fechas-abiertas.js';
import { InventarioDeOrdenesEnMediador } from '../infraestructura/inventario-de-ordenes-en-mediador.js';
import { RepositorioDeCostosDrizzle } from '../infraestructura/persistencia/repositorio-de-costos.drizzle.js';

export function dependenciasDeCostos(): DependenciasDeCostos {
  const { unidadDeTrabajo, auditoria, publicadorDeEventos } = dependenciasCompartidas();
  return {
    ...{ unidadDeTrabajo, auditoria, publicadorDeEventos },
    costos: new RepositorioDeCostosDrizzle(),
    inventario: new InventarioDeOrdenesEnMediador(),
    fechas: new FechasAbiertasDeProduccion(),
  };
}

/**
 * Escucha los cambios de costo **dentro** de la transacción de quien los causa. Se apunta como de Inventarios a
 * propósito: lo que un lote consumió sigue en la empresa aunque Producción se apague, e Inventarios ya no asienta por
 * ella el cambio de su costo. Sin lotes anotados no hace nada.
 */
function escucharCambiosDeCosto(dependencias: DependenciasDeCostos): void {
  const atender = new AtenderCambiosDeCosto(new RegistrarDiferenciasDeCosto(dependencias));
  mediador.escuchar('inventarios', 'core.eventos_registrados', (aviso, operador) =>
    atender.ejecutar(operador, aviso.eventos),
  );
}

export function rutasDeCostos(): FastifyPluginAsync {
  const dependencias = dependenciasDeCostos();
  escucharCambiosDeCosto(dependencias);
  return rutasCostos({
    consultar: new ConsultarCostos(dependencias),
    ponerAlDia: new PonerAlDiaLosCostos(dependencias),
    deshacer: new DeshacerActualizacion(dependencias),
  });
}
