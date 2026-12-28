import { configuracion } from '../../../configuracion.js';
import { ConsultarRespaldoParaLaEmpresa } from './aplicacion/casos-uso/consultar-respaldo-para-la-empresa.js';
import { ConsultarRespaldoParaSoporte } from './aplicacion/casos-uso/consultar-respaldo-para-soporte.js';
import { rutasRespaldos } from './http/respaldos.rutas.js';
import { EstadoDelRespaldoEnArchivo } from './infraestructura/estado-del-respaldo-en-archivo.js';

/** Raíz de composición del aviso de respaldos. No usa la base: el estado es del servidor, no de una empresa. */
export function componerRespaldos() {
  const lector = new EstadoDelRespaldoEnArchivo({
    respaldo: configuracion.RUTA_ESTADO_DEL_RESPALDO,
    nube: configuracion.RUTA_ESTADO_DE_LA_NUBE,
  });
  const paraSoporte = new ConsultarRespaldoParaSoporte({ lector, ahora: () => new Date() });
  return rutasRespaldos({ paraSoporte, paraLaEmpresa: new ConsultarRespaldoParaLaEmpresa(paraSoporte) });
}
