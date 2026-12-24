import { describe, expect, it } from 'vitest';
import { avisosDeLaPropuesta, avisosDeLaRecuperacion } from './avisos-de-castigo.js';

const datos = (tipo: string, inscrita: boolean) => ({
  tipo,
  inscrita,
  clase: tipo === 'devolucion_por_cobrar' ? ('formal' as const) : ('control' as const),
  regimenIsr: 'utilidades' as const,
  libroDeComprasActivo: true,
});

describe('castigar y recuperar dinero devuelto de un cheque rechazado', () => {
  it.each(['devolucion_por_cobrar', 'devolucion_por_cobrar_de_control'])(
    '%s no se ofrece como deducible ni lleva el aviso del régimen',
    (tipo) => {
      const { avisos, avisoDeIsr } = avisosDeLaPropuesta(datos(tipo, true));

      expect(avisoDeIsr).toBeNull();
      expect(avisos).toEqual([expect.stringMatching(/no lo trate como cuenta incobrable deducible/)]);
      expect(avisosDeLaRecuperacion(datos(tipo, true))).toEqual([
        expect.stringMatching(/Si dedujo esta pérdida, consulte a su contador/),
      ]);
    },
  );

  it('en una empresa no inscrita solo dice «Solo control»', () => {
    const noInscrita = datos('devolucion_por_cobrar', false);

    expect(avisosDeLaPropuesta(noInscrita).avisos).toEqual([expect.stringMatching(/^Solo control/)]);
    expect(avisosDeLaRecuperacion(noInscrita)).toEqual(avisosDeLaPropuesta(noInscrita).avisos);
  });
});
