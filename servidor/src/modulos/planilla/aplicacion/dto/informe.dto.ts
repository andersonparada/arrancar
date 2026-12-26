import type { AvisoDePago } from '../../dominio/pagos/avisos-de-pago.js';
import type { InformeAlJuzgado } from '../puertos/puertos-de-informes.js';

export interface InformeDto extends InformeAlJuzgado {
  avisos: AvisoDePago[];
}
