/** Un conteo del efectivo guardado. El dinero va en centavos. */
export interface ConteoDeValores {
  id: string;
  /** La pone el servidor: el día en que se contó. */
  fecha: string;
  /** El instante, tomado con el candado del dinero puesto. */
  contadoEn: string;
  contadoCentavos: number;
  esperadoCentavos: number;
  /** Solo si contó otra persona que la que lo registra. */
  contadoPor: string | null;
  registradoPorId: string;
}

export const diferenciaDe = ({ contadoCentavos, esperadoCentavos }: ConteoDeValores): number =>
  contadoCentavos - esperadoCentavos;
