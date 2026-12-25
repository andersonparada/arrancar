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

type Resultado = 'libre' | 'avisar' | 'bloquear';
type Del = { resultado: Resultado; iva?: boolean; isr?: boolean };

const respuesta = ({ resultado, iva = true, isr = false }: Del) => ({
  resultado,
  mensaje: 'Del libro',
  efecto: { iva, isr },
});

/**
 * Un pago en efectivo de Q10,000.00 sobre `f1`, con lo que el libro diga de los cargos nuevos y del de antes (por
 * omisión, lo mismo).
 */
function exigir(nuevos: Del | Resultado, lineas: ReturnType<typeof linea>[], deAntes?: Del) {
  const delNuevo = typeof nuevos === 'string' ? { resultado: nuevos } : nuevos;
  const reaplicacion = new BancarizacionAlReaplicar({
    bloqueoDeBancarizacion: {} as never,
    bancarizacionDelLibro: {
      evaluar: async (_: unknown, { cargos }: { cargos: { documentoDeCompraId: string }[] }) =>
        respuesta(cargos[0]!.documentoDeCompraId === 'f1' ? (deAntes ?? delNuevo) : delNuevo),
    } as never,
    consultas: { buscar: async (id: string) => linea(id, 0).fila } as never,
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

  it('no pasa un pago sin efecto fiscal a facturas que sí lo tienen, aunque nada crezca', async () => {
    for (const resultado of ['libre', 'avisar'] as const) {
      await expect(exigir('bloquear', [linea('f2', 1_000_000)], { resultado })).rejects.toMatchObject({
        codigo: 'reaplicacion_sobre_el_umbral',
      });
    }
  });

  it('no pasa de perder solo el costo o solo el crédito fiscal a perder los dos', async () => {
    const ambos = { resultado: 'bloquear', iva: true, isr: true } as const;
    for (const deAntes of [
      { iva: false, isr: true },
      { iva: true, isr: false },
    ]) {
      const antes = { resultado: 'bloquear' as const, ...deAntes };
      await expect(exigir(ambos, [linea('f2', 1_000_000)], antes)).rejects.toMatchObject({
        codigo: 'reaplicacion_sobre_el_umbral',
      });
    }
    await expect(exigir('bloquear', [linea('f2', 1_000_000)], ambos)).resolves.toEqual(['Del libro']);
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
