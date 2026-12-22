import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaDeRecibo } from '../../servicios/planillas.tipos';
import { textoDelAjusteReducido, textoDelSaldoAjustado } from './avisos-del-saldo-ajustado';

const linea = (cambios: Partial<LineaDeRecibo> = {}): LineaDeRecibo =>
  ({ monto: '1000.00', montoAjustado: '5000.00', pendienteNoDescontado: '7000.00', ...cambios }) as LineaDeRecibo;
const sinEspacios = (texto: string | null) => (texto ?? '').replace(/\s/g, ' ');
const RECORDATORIO = 'Si tiene convenio de descuento con el tercero, comuníquele la baja y el saldo no retenido.';

describe('textos del ajuste a mano en el finiquito (séptima revisión)', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('un ajuste que pasa del saldo se redujo al saldo vigente del descuento y no deja saldo', () => {
    const dicho = sinEspacios(
      textoDelAjusteReducido(
        { clase: 'anticipo', causa: 'saldo_del_descuento' },
        linea({ monto: '8000.00', montoAjustado: '9000.00', pendienteNoDescontado: '0.00' }),
      ),
    );

    expect(dicho).toBe(
      'El anticipo de salario ajustado a Q 9,000.00 se redujo a Q 8,000.00, que es el saldo vigente del descuento.',
    );
  });

  it('un préstamo de tercero reducido o ajustado a menos recuerda avisar al acreedor; un anticipo, no', () => {
    const reducido = sinEspacios(
      textoDelAjusteReducido({ clase: 'prestamo_de_tercero', causa: 'limite_legal' }, linea()),
    );
    const ajustado = sinEspacios(
      textoDelSaldoAjustado({ clase: 'otro_voluntario', causa: 'ajustado_por_la_empresa' }, linea()),
    );
    const delPatrono = sinEspacios(textoDelAjusteReducido({ clase: 'anticipo', causa: 'sin_disponible' }, linea()));

    expect(reducido.endsWith(RECORDATORIO)).toBe(true);
    expect(ajustado.endsWith(RECORDATORIO)).toBe(true);
    expect(delPatrono).not.toContain('convenio');
  });
});
