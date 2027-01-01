import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/produccion-correcciones.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { correccionesDelReporte } from '../infraestructura/persistencia/correcciones-del-reporte.consulta.js';

/** El mediador no revisa permisos del módulo que responde: se revisan aquí (O8). */
async function permisosDe({ usuarioId, cuentaId }: Operador): Promise<(permiso: string) => boolean> {
  const { roles, directos } = await permisosDeUsuario.enCuenta(usuarioId, cuentaId);
  return (permiso) =>
    directos.includes(permiso) || roles.some((rol) => rol.accesoTotal || rol.permisos.includes(permiso));
}

/** El grupo «Correcciones de peso» del reporte de Inventarios. */
export function responderReporteDeCorrecciones(): void {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  mediador.responder('produccion', 'inventarios.correcciones_de_peso', async (periodo, operador) => {
    const puede = await permisosDe(operador);
    if (!puede('produccion.correcciones-de-peso.ver')) return [];
    // Ver no da derecho a llevárselo (O8).
    if (periodo.paraExportar && !puede('produccion.correcciones-de-peso.exportar')) return [];
    const verCostos = puede('produccion.costos.ver') && puede('inventarios.costos.ver');
    const filas = await unidadDeTrabajo.ejecutar(operador, () =>
      correccionesDelReporte({ desde: periodo.desde, hasta: periodo.hasta }),
    );
    return verCostos ? filas : filas.map((fila) => ({ ...fila, efectoCentavos: null }));
  });
}
