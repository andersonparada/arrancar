import type {
  LecturaDelCertificado,
  OcupacionDelDisco,
  UmbralesDeVigilancia,
} from '../../dominio/avisos-del-servidor.js';

export interface MedidorDeDisco {
  /** Nunca falla: `null` si no se pudo medir. */
  medir(): Promise<OcupacionDelDisco | null>;
}

export interface LectorDelCertificado {
  /** Nunca falla: un certificado que no se puede leer también es una respuesta. */
  leer(): Promise<LecturaDelCertificado>;
}

export interface AjustesDeVigilancia {
  umbrales(): Promise<UmbralesDeVigilancia>;
}
