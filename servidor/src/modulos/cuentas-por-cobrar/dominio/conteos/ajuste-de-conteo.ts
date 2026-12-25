import type { DestinoDelFaltante, EstadoDeAjusteDeConteo, TipoDeAjusteDeConteo } from './tipos-de-ajuste.js';

/** Por qué un conteo no cuadró. El monto va en centavos, siempre positivo: el tipo dice si sube o baja el saldo. */
export interface AjusteDeConteo {
  id: string;
  conteoId: string;
  /** La del conteo. */
  fecha: string;
  tipo: TipoDeAjusteDeConteo;
  montoCentavos: number;
  destinoDelFaltante: DestinoDelFaltante | null;
  motivo: string;
  estado: EstadoDeAjusteDeConteo;
}
