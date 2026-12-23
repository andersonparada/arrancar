import type { ReciboDto } from './recibo.dto.js';

/** Los avisos que se corrigen en la ficha de la persona (su localidad o su salario). */
const SE_CORRIGEN_EN_LA_FICHA = new Set(['embargo_sin_minimo_conocido']);

/** Le dice a la pantalla a qué ficha llevar (§37.18, k). Quien no ve embargos no recibe el aviso ni el enlace. */
export function conEnlacesDeAvisos(recibo: ReciboDto): ReciboDto {
  const avisos = recibo.avisos.map((aviso) =>
    SE_CORRIGEN_EN_LA_FICHA.has(aviso.codigo) ? { ...aviso, enlace: { trabajadorId: recibo.trabajadorId } } : aviso,
  );
  return { ...recibo, avisos };
}
