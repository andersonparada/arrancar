import { describe, expect, it } from 'vitest';
import { errorDelMotivoDeResolucion, seResuelveAMano } from './resolucion-de-hecho';

describe('marcar resuelto un hecho', () => {
  it('solo se ofrece en el anticipo de la apertura por revisar', () => {
    const errorCodigo = 'anticipo_anterior_al_inicio_por_revisar';

    expect(seResuelveAMano({ origen: 'hecho', errorCodigo })).toBe(true);
    expect(seResuelveAMano({ origen: 'evento', errorCodigo })).toBe(false);
    expect(seResuelveAMano({ origen: 'hecho', errorCodigo: 'falta_enlace' })).toBe(false);
  });

  it('pide un motivo de 10 a 300 letras', () => {
    expect(errorDelMotivoDeResolucion('corto')).not.toBeNull();
    expect(errorDelMotivoDeResolucion('Se hizo la partida manual 14')).toBeNull();
  });
});
