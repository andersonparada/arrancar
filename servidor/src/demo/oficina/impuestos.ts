/** Los impuestos de cada mes: se pagan el siguiente, con su constancia en los libros. */
import type { Libros } from './empresa.js';
import { CUOTA_DE_C, IMPUESTOS_DE_A, IMPUESTOS_DE_B, RETENCION_DEL_ALQUILER } from './datos.js';
import { habilDesde, mesSiguiente, type MesDeLaOficina } from './plan.js';
import { nota } from './tesoreria.js';

/** El ISR y la retención de `mes`, el día `fecha`: el pago en Bancos y la constancia en cada libro. */
export async function enterarElIsr(libros: Libros, mes: string, fecha: string): Promise<void> {
  await nota(libros, { concepto: 'ISR por pagar', fecha, monto: IMPUESTOS_DE_A.isr, referencia: `ISR de ${mes}` });
  await nota(libros, {
    ...{ concepto: 'Retenciones de ISR por pagar', fecha, monto: RETENCION_DEL_ALQUILER },
    referencia: `Retenciones de ${mes}`,
  });
  await libros.contadora.post(`/api/libro-de-ventas/isr-mensual/${mes}/pagado`, {
    ...{ pagadoEn: fecha, numeroDeFormulario: `EJEMPLO-${mes}` },
  });
  await libros.contadora.post('/api/libro-de-compras/retenciones/enteros', {
    ...{ mes, grupo: 'isr_opcional', fechaDePago: fecha, documentoDePago: `EJEMPLO-${mes}` },
    impuesto: (RETENCION_DEL_ALQUILER / 100).toFixed(2),
  });
}

const IMPUESTOS_DEL_SIGUIENTE: Record<string, (libros: Libros, mes: string) => Promise<void>> = {
  A: async (libros, mes) => {
    const siguiente = mesSiguiente(mes);
    await enterarElIsr(libros, mes, habilDesde(siguiente, 12));
    await nota(libros, {
      ...{ concepto: 'IVA por pagar', fecha: habilDesde(siguiente, 24), monto: IMPUESTOS_DE_A.iva },
      referencia: `IVA de ${mes}`,
    });
  },
  B: (libros, mes) =>
    nota(libros, {
      ...{
        concepto: 'IVA por pagar',
        fecha: habilDesde(mesSiguiente(mes), 24),
        monto: IMPUESTOS_DE_B.debito - IMPUESTOS_DE_B.credito,
      },
      referencia: `IVA de ${mes}`,
    }),
  C: (libros, mes) =>
    nota(libros, {
      ...{ concepto: 'Cuota de pequeño contribuyente', fecha: habilDesde(mesSiguiente(mes), 12), monto: CUOTA_DE_C },
      referencia: `Cuota de ${mes}`,
    }),
};

export const pagarImpuestos = (libros: Libros, { mes }: MesDeLaOficina): Promise<void> =>
  IMPUESTOS_DEL_SIGUIENTE[libros.empresa.clave]!(libros, mes);
