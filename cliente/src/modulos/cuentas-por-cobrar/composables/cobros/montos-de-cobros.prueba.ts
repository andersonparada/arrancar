import dineroDelCobro from '../../componentes/cobros/DineroDelCobro.vue?raw';
import filaDeRetencion from '../../componentes/cobros/FilaDeRetencionNueva.vue?raw';
import { describe, expect, it } from 'vitest';
import { edicionInicialDeCobro, resumenDelCobro, retencionNuevaVacia, solicitudDeCobro } from './edicion-de-cobro';

const fuentes: Record<string, string> = {
  'DineroDelCobro.vue': dineroDelCobro,
  'FilaDeRetencionNueva.vue': filaDeRetencion,
};

describe('el dinero que se escribe en el cobro viaja como texto', () => {
  it('lo que se escribe en el monto y en la retención nueva se lee como importe', () => {
    const edicion = {
      ...edicionInicialDeCobro('cliente-1'),
      monto: '500',
      aplicado: { a: '500.00' },
      retencionesNuevas: [
        { ...retencionNuevaVacia('a'), regla: 'iva_otro_agente' as const, base: '100', monto: '12.50' },
      ],
    };
    expect(resumenDelCobro(edicion)).toMatchObject({ recibidoCentavos: 50000, retenidoCentavos: 1250 });
    expect(solicitudDeCobro(edicion).retencionesNuevas?.[0]).toMatchObject({ base: '100', monto: '12.50' });
  });

  it.each(['DineroDelCobro.vue', 'FilaDeRetencionNueva.vue'])(
    '%s no usa campos tipo number, porque Vue los convertiría a número',
    (archivo) => {
      expect(fuentes[archivo]).not.toContain('tipo="number"');
      expect(fuentes[archivo]).toContain('modo-de-entrada="decimal"');
    },
  );
});
