import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RecalcularEstimados } from '../aplicacion/casos-uso/dias-de-cuadrilla/recalcular-estimados.js';
import { MinimosDeLaLey } from '../aplicacion/minimos-de-labores.js';
import { ConsultasDeDiasDrizzle } from '../infraestructura/persistencia/consultas-de-dias.drizzle.js';
import { EstimadosGuardadosDrizzle } from '../infraestructura/persistencia/estimados-guardados.drizzle.js';
import { RepositorioDeDatosPatronalesDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-patronales.drizzle.js';
import { PrestacionesQueSeProvisionan } from '../aplicacion/casos-uso/dias-de-cuadrilla/prestaciones-que-se-provisionan.js';
import { CostoEstimadoDeLabores } from '../aplicacion/casos-uso/dias-de-cuadrilla/costo-estimado-de-labores.js';
import { ConsultasDeCostoEstimadoDrizzle } from '../infraestructura/persistencia/consultas-de-costo-estimado.drizzle.js';
import {
  ReglasDelEstimadoEnConfiguracion,
  ReservaDeIndemnizacionEnConfiguracion,
} from '../infraestructura/reglas-del-estimado-en-configuracion.js';
import { lectorDeCifras } from './cifras.js';

/** El que vuelve a estimar los días ya guardados cuando cambia lo que se paga por ellos. */
export function recalculoDeEstimados(): RecalcularEstimados {
  return new RecalcularEstimados({
    estimados: new EstimadosGuardadosDrizzle(),
    consultas: new ConsultasDeDiasDrizzle(),
    cifras: lectorDeCifras,
    estimado: new ReglasDelEstimadoEnConfiguracion(),
    minimos: new MinimosDeLaLey(lectorDeCifras, new RepositorioDeDatosPatronalesDrizzle()),
  });
}

/**
 * Atiende el costo estimado que Cultivos pide de sus siembras y las prestaciones con que lo completa. No tiene ruta ni permiso propio: lo exige la ruta de
 * Cultivos. Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderElCostoEstimado(): FastifyPluginAsync {
  const costo = new CostoEstimadoDeLabores({
    consultas: new ConsultasDeCostoEstimadoDrizzle(),
    estimado: new ReglasDelEstimadoEnConfiguracion(),
    cifras: lectorDeCifras,
  });
  mediador.atender('planilla', 'planilla.costo_estimado_de_labores', (datos, operador) =>
    costo.ejecutar(operador, datos),
  );
  const prestaciones = new PrestacionesQueSeProvisionan({
    reserva: new ReservaDeIndemnizacionEnConfiguracion(),
    cifras: lectorDeCifras,
    reloj: dependenciasCompartidas().reloj,
  });
  mediador.atender('planilla', 'planilla.prestaciones_que_provisiona', (_, operador) =>
    prestaciones.ejecutar(operador),
  );
  return async () => {};
}
