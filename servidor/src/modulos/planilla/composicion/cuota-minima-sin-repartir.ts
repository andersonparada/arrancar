import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import '../../core/contratos/planilla-cuota-minima.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ConsultarCuotaMinimaSinRepartir } from '../aplicacion/casos-uso/declaraciones/cuota-minima-sin-repartir.js';
import { PermisoDeVerMontosEnAutorizacion } from '../infraestructura/permiso-de-ver-montos-en-autorizacion.js';
import { ConsultasDeDeclaracionesDrizzle } from '../infraestructura/persistencia/consultas-de-declaraciones.drizzle.js';
import { PoliticasDeDeclaracionesEnConfiguracion } from '../infraestructura/politicas-de-declaraciones-en-configuracion.js';

/** Atiende lo que Cultivos pregunta para su rentabilidad. Sin ruta ni permiso propio: los exige la ruta de Cultivos. */
export function atenderLaCuotaMinimaSinRepartir(): void {
  const consulta = new ConsultarCuotaMinimaSinRepartir({
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    consultas: new ConsultasDeDeclaracionesDrizzle(),
    politicas: new PoliticasDeDeclaracionesEnConfiguracion(),
    montos: new PermisoDeVerMontosEnAutorizacion(permisosDeUsuario),
  });
  mediador.atender('planilla', 'planilla.cuota_minima_sin_repartir', (datos, operador) =>
    consulta.ejecutar(operador, datos),
  );
}
