import { describe, expect, it } from 'vitest';
import { errorDelMotivoDeResolucion, resumenDeLaResolucion, seResuelveAMano } from './resolucion-de-hecho';

describe('marcar resuelto un hecho', () => {
  it('se ofrece también en lo anulado que la apertura ya traía', () => {
    const errorCodigo = 'anulacion_de_lo_recogido_por_revisar';

    expect(seResuelveAMano({ origen: 'hecho', errorCodigo })).toBe(true);
    expect(resumenDeLaResolucion(errorCodigo)).toContain('La apertura ya incluía');
  });

  it('solo se ofrece en lo que el contador atiende con su partida', () => {
    const errorCodigo = 'anticipo_anterior_al_inicio_por_revisar';

    expect(seResuelveAMano({ origen: 'hecho', errorCodigo })).toBe(true);
    expect(seResuelveAMano({ origen: 'evento', errorCodigo })).toBe(false);
    expect(seResuelveAMano({ origen: 'hecho', errorCodigo: 'falta_enlace' })).toBe(false);
  });

  it('se ofrece en un movimiento que todavía no se registra solo', () => {
    const errorCodigo = 'sin_regla_contable';

    expect(seResuelveAMano({ origen: 'hecho', errorCodigo })).toBe(true);
    expect(resumenDeLaResolucion(errorCodigo)).toContain('todavía no registra');
  });

  it('se ofrece en lo no liquidado como renta del trabajo, con su propio texto', () => {
    const errorCodigo = 'destino_de_lo_no_liquidado_sin_regla';

    expect(seResuelveAMano({ origen: 'hecho', errorCodigo })).toBe(true);
    expect(resumenDeLaResolucion(errorCodigo)).toContain('renta del trabajo');
    expect(resumenDeLaResolucion(errorCodigo)).not.toContain('La apertura ya incluía');
  });

  it('pide un motivo de 10 a 300 letras', () => {
    expect(errorDelMotivoDeResolucion('corto')).not.toBeNull();
    expect(errorDelMotivoDeResolucion('Se hizo la partida manual 14')).toBeNull();
  });
});
