import type { AvisoDeEmpresa } from '../../servicios/datos-patronales.api';

/** De los avisos de la empresa, el único que interesa junto a las planillas: el de la reserva para indemnizaciones. */
export const soloElDeLaReserva = (avisos: AvisoDeEmpresa[]): AvisoDeEmpresa[] =>
  avisos.filter(({ codigo }) => codigo === 'reserva_de_indemnizacion_sin_decidir');
