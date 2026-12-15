import type { AplicacionSanitaria, AplicacionSanitariaId } from '../../dominio/aplicacion-sanitaria.js';

/** Una aplicación guardada con quién la registró (para reconocer el reintento de la misma persona). */
export interface AplicacionGuardada {
  aplicacion: AplicacionSanitaria;
  registradaPor: string | null;
}

/** Guarda y recupera las aplicaciones para modificarlas. La seguridad por empresa y por finca del animal (RLS) limita lo que se ve. */
export interface RepositorioAplicaciones {
  buscar(id: AplicacionSanitariaId): Promise<AplicacionSanitaria | null>;
  /** La aplicación que ya creó esa clave de captura, entre las que el operador ve. */
  buscarPorClave(claveDeCaptura: string): Promise<AplicacionGuardada | null>;
  /** Guarda la aplicación; devuelve falso si no se guardó por chocar con la misma clave de captura. */
  agregar(aplicacion: AplicacionSanitaria): Promise<boolean>;
  /** Guarda la salida de bodega que descargó la aplicación recién agregada. */
  guardarDescarga(aplicacion: AplicacionSanitaria): Promise<void>;
  /** Guarda lo único que cambia de una aplicación ya registrada: su anulación. */
  guardarAnulacion(aplicacion: AplicacionSanitaria): Promise<void>;
  eliminar(aplicacion: AplicacionSanitaria): Promise<void>;
}
