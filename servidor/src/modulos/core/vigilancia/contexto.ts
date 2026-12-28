import { configuracion, esProduccion } from '../../../configuracion.js';
import { configuracion as piezasDeConfiguracion } from '../configuracion/contexto.js';
import { ConsultarServidorParaLaEmpresa } from './aplicacion/casos-uso/consultar-servidor-para-la-empresa.js';
import { ConsultarServidorParaSoporte } from './aplicacion/casos-uso/consultar-servidor-para-soporte.js';
import { rutasVigilancia } from './http/vigilancia.rutas.js';
import { AjustesEnConfiguracion } from './infraestructura/ajustes-en-configuracion.js';
import { CertificadoPorTls } from './infraestructura/certificado-por-tls.js';
import { DiscoDelSistema } from './infraestructura/disco-del-sistema.js';

/** La etiqueta de la imagen que se deja por omisión no dice qué versión es. */
const versionInstalada = (etiqueta: string | undefined) => (etiqueta && etiqueta !== 'actual' ? etiqueta : null);

/** Raíz de composición de los avisos del servidor. Solo se vigila en producción: en desarrollo no molestan. */
export function componerVigilancia() {
  const paraSoporte = new ConsultarServidorParaSoporte({
    vigilado: esProduccion,
    version: versionInstalada(configuracion.VERSION_INSTALADA),
    disco: new DiscoDelSistema(configuracion.RUTA_ALMACENAMIENTO),
    certificado: new CertificadoPorTls({
      destino: configuracion.CERTIFICADO_VIGILADO_EN,
      urlPublica: configuracion.URL_PUBLICA,
    }),
    ajustes: new AjustesEnConfiguracion(piezasDeConfiguracion.lector),
    ahora: () => new Date(),
  });
  return rutasVigilancia({ paraSoporte, paraLaEmpresa: new ConsultarServidorParaLaEmpresa(paraSoporte) });
}
