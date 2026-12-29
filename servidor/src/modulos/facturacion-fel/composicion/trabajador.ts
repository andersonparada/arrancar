import { configuracion as entorno, esProduccion } from '../../../configuracion.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { DESTINO_INSTALACION } from '../../core/configuracion/dominio/destino.js';
import { CortePorCertificador } from '../aplicacion/motor/corte-por-certificador.js';
import { certificadoresBloqueados } from '../aplicacion/motor/interruptor-de-envio.js';
import { ProcesarSolicitud } from '../aplicacion/motor/procesar-solicitud.js';
import { TrabajadorFel } from '../aplicacion/motor/trabajador.js';
import { crearCertificadores } from '../infraestructura/certificadores/indice.js';
import { ColaDeSolicitudesPostgres } from '../infraestructura/persistencia/cola-de-solicitudes.postgres.js';
import { registrarTrabajador } from './despertador.js';
import { dependenciasDelMotor } from './motor.js';

/** Emitir, consultar y bajar el PDF caben de sobra en un turno. */
async function segundosDeTurno(): Promise<number> {
  const clave = 'facturacion-fel.envio.segundos_de_espera';
  return 3 * (await configuracion.lector.obtener<number>(clave, DESTINO_INSTALACION)) + 60;
}

/** Arranca el envío de facturas; lo llama solo el proceso del servidor. */
export function iniciarTrabajadorFel(alFallar: (error: unknown) => void): TrabajadorFel {
  const motor = dependenciasDelMotor(dependenciasCompartidas(), alFallar);
  const claves = crearCertificadores({ enviar: () => Promise.reject(new Error('No envía')) }).keys();
  const bloqueados = certificadoresBloqueados(claves, { esProduccion, habilitado: entorno.FEL_ENVIO_HABILITADO });
  const trabajador = new TrabajadorFel({
    cola: new ColaDeSolicitudesPostgres(),
    procesar: new ProcesarSolicitud(motor),
    corte: new CortePorCertificador(),
    bloqueados: () => bloqueados,
    segundosDeTurno,
    alFallar,
  });
  registrarTrabajador(trabajador);
  trabajador.iniciar();
  return trabajador;
}
