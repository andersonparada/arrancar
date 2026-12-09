import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { PruebaDeAlineacion } from './tipos-de-formatos-de-cheque';
import type {
  DatosDeBaseNueva,
  DatosDeVersionNueva,
  PlantillaDeSoporte,
  ResumenDeVersionConUso,
  VersionDePlantilla,
  VersionDePlantillaConUso,
} from './tipos-de-plantillas-de-soporte';

const RUTA = '/bancos/plantillas-de-cheque';

/** Las bases de cheque de la instalación: solo soporte, sin empresa activa y sin Excel. */
export class ApiPlantillasDeCheque {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<PlantillaDeSoporte[]>(RUTA);
  }

  versiones(clave: string) {
    return this.http.obtener<ResumenDeVersionConUso[]>(`${RUTA}/${clave}/versiones`);
  }

  version(clave: string, numero: number) {
    return this.http.obtener<VersionDePlantillaConUso>(`${RUTA}/${clave}/versiones/${numero}`);
  }

  prueba(clave: string, numero: number) {
    return this.http.obtener<PruebaDeAlineacion>(`${RUTA}/${clave}/versiones/${numero}/prueba`);
  }

  crear(datos: DatosDeBaseNueva) {
    return this.http.crear<VersionDePlantilla>(RUTA, datos);
  }

  /** 409 si `basadaEn` ya no es la última versión (otro soporte publicó antes). */
  publicar(clave: string, datos: DatosDeVersionNueva) {
    return this.http.crear<VersionDePlantilla>(`${RUTA}/${clave}/versiones`, datos);
  }

  inactivar(clave: string, motivo: string) {
    return this.http.crear<VersionDePlantilla>(`${RUTA}/${clave}/inactivar`, { motivo });
  }

  reactivar(clave: string, motivo: string) {
    return this.http.crear<VersionDePlantilla>(`${RUTA}/${clave}/reactivar`, { motivo });
  }

  /** Publica una versión más con las medidas de la semilla (solo las cuatro bases de fábrica). */
  deFabrica(clave: string, motivo: string) {
    return this.http.crear<VersionDePlantilla>(`${RUTA}/${clave}/de-fabrica`, { motivo });
  }
}

export const apiPlantillasDeCheque = new ApiPlantillasDeCheque(clienteHttp);
