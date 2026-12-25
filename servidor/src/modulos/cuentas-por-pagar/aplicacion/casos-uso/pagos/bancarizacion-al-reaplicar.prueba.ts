import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { BancarizacionAlReaplicar } from './bancarizacion-al-reaplicar.js';

const UMBRAL = 3_000_000;

const linea = (id: string, montoCentavos: number, totalCentavos = 100_000) => ({
  montoCentavos,
  fila: {
    documento: {
      ...{ id, documentoId: id, origen: 'libro_de_compras', totalCentavos, retencionesCentavos: 0 },
      ...{ serie: 'A', numero: id },
    },
    libro: { proveedorNombre: 'Agro' },
  },
});

/** Un pago en efectivo de Q10,000.00 sobre `f1`, con lo que el libro diga de los cargos nuevos. */
function exigir(resultado: 'libre' | 'avisar' | 'bloquear', lineas: ReturnType<typeof linea>[]) {
  const reaplicacion = new BancarizacionAlReaplicar({
    bloqueoDeBancarizacion: {} as never,
    bancarizacionDelLibro: { evaluar: async () => ({ resultado, mensaje: 'Del libro' }) } as never,
    fiscal: {} as never,
    pagos: { conRetencionYaDescontada: async () => new Set<string>() } as never,
    umbral: { centavos: async () => UMBRAL },
  });
  const pago = {
    ...{ forma: 'efectivo', motivoSinBancarizar: null, proveedorId: 'p', fecha: '2026-12-05' },
    lineas: [{ cargoId: 'f1', montoCentavos: 1_000_000, retencionDescontadaCentavos: 0 }],
  };
  return reaplicacion.exigir(operadorDePrueba(), {
    pago: pago as never,
    lineas: lineas as never,
    fechaDeInicio: null,
  });
}

describe('bancarización al reaplicar', () => {
  it('lo pagado después no bloquea lo que solo cambia de factura: queda el aviso', async () => {
    await expect(exigir('bloquear', [linea('f2', 1_000_000)])).resolves.toEqual(['Del libro']);
  });

  it('pasar el pago a una factura del umbral o más se rechaza', async () => {
    await expect(exigir('bloquear', [linea('f3', 1_000_000, 3_500_000)])).rejects.toMatchObject({
      codigo: 'reaplicacion_sobre_el_umbral',
    });
  });

  it('el aviso de la empresa sin datos fiscales no se pierde, y sin nada que decir no hay avisos', async () => {
    await expect(exigir('avisar', [linea('f3', 1_000_000, 3_500_000)])).resolves.toEqual(['Del libro']);
    await expect(exigir('libre', [linea('f2', 1_000_000)])).resolves.toEqual([]);
  });
});
