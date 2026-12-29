import { describe, expect, it } from 'vitest';
import { NOTA_DE_RESPALDO, revisarElUmbral, type RevisionDelUmbral } from './umbral.js';

const MOTIVO = 'lo pagado a Don Juan en 03/2027 llega a Q30,000.00';

const revision = (cambios: Partial<RevisionDelUmbral> = {}): RevisionDelUmbral => ({
  bancarizacion: { motivo: MOTIVO, efecto: { iva: true, isr: true } },
  tipoDeRespaldo: 'liquidacion_firmada',
  politica: 'avisar',
  confirmado: true,
  ...cambios,
});

describe('el aviso del umbral', () => {
  it('avisa con el motivo y lo que se perdería, y pide confirmar', () => {
    expect(revisarElUmbral(revision())).toEqual({
      avisoDelUmbral: 'avisar',
      avisos: [
        'Lo pagado a Don Juan en 03/2027 llega a Q30,000.00. Compensar no es pagar por banco. Sin escritura pública, la SAT podría rechazar el gasto y el crédito del IVA. Consulte a su contador antes de firmar, o páguense por banco.',
      ],
    });
    expect(() => revisarElUmbral(revision({ confirmado: false }))).toThrow(/confírmelo/);
  });

  it('nombra solo lo que se pierde', () => {
    const solo = (efecto: { iva: boolean; isr: boolean }) =>
      revisarElUmbral(revision({ bancarizacion: { motivo: MOTIVO, efecto } })).avisos[0];
    expect(solo({ iva: true, isr: false })).toContain('rechazar el crédito del IVA.');
    expect(solo({ iva: false, isr: true })).toContain('rechazar el gasto.');
  });

  it('bloquear rechaza, con cuenta corriente también; con escritura ni avisa ni rechaza', () => {
    const politica = 'bloquear' as const;
    expect(() => revisarElUmbral(revision({ politica }))).toThrow(/no permite/);
    expect(() => revisarElUmbral(revision({ politica, tipoDeRespaldo: 'contrato_de_cuenta_corriente' }))).toThrow();
    expect(revisarElUmbral(revision({ politica, tipoDeRespaldo: 'escritura_publica' }))).toEqual({
      avisoDelUmbral: null,
      avisos: [],
    });
  });

  it('sin datos fiscales avisa, pide completarlos y nunca bloquea', () => {
    const bancarizacion = { motivo: MOTIVO, efecto: null };
    const { avisos } = revisarElUmbral(revision({ bancarizacion, politica: 'bloquear' }));
    expect(avisos).toHaveLength(2);
    expect(avisos[1]).toContain('datos fiscales');
  });

  it('bajo el umbral solo va la nota; sin nada que perder, nada', () => {
    const bajo = { motivo: null, efecto: { iva: true, isr: false } };
    expect(revisarElUmbral(revision({ bancarizacion: bajo }))).toEqual({
      avisoDelUmbral: null,
      avisos: [NOTA_DE_RESPALDO],
    });
    const nada = { motivo: MOTIVO, efecto: { iva: false, isr: false } };
    expect(revisarElUmbral(revision({ bancarizacion: nada, politica: 'bloquear' }))).toEqual({
      avisoDelUmbral: null,
      avisos: [],
    });
  });
});
