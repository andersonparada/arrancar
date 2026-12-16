import type { AvisoDeCosecha } from '../../dto/cosecha.dto.js';
import type { CosechaCosteada } from './costear-cosecha.js';

const ANOTE = 'Anote la producción esperada del ciclo para repartir mejor el costo.';

/** Los avisos que deja el costeo de una cosecha: no impiden guardarla (el cierre del ciclo corrige la diferencia). */
export function avisosDeCosteo(costeada: CosechaCosteada): AvisoDeCosecha[] {
  const avisos: AvisoDeCosecha[] = [];
  if (costeada.subproductoImportante)
    avisos.push({
      codigo: 'subproducto_importante',
      mensaje:
        'Los subproductos pasan del umbral del valor cosechado del ciclo: si ya no son de poca importancia, cambie su papel a coproducto en el cultivo.',
    });
  if (costeada.subproductoSinSaldo)
    avisos.push({
      codigo: 'subproducto_sin_saldo',
      mensaje: 'El saldo del ciclo no alcanzó: el subproducto entró a un valor menor que su valor neto de venta.',
    });
  if (costeada.sinProduccionEsperada)
    avisos.push({
      codigo: 'sin_produccion_esperada',
      mensaje: `El ciclo no tiene producción esperada: el costo salió del acumulado a la fecha. ${ANOTE}`,
    });
  if (costeada.coproductoSinProduccionEsperada)
    avisos.push({
      codigo: 'coproducto_sin_produccion_esperada',
      mensaje: `El ciclo no tiene la producción esperada de un coproducto: el costo salió del acumulado a la fecha. ${ANOTE}`,
    });
  return avisos;
}
