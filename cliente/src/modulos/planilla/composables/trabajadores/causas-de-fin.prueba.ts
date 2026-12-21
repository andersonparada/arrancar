import { describe, expect, it } from 'vitest';
import {
  CAUSAS_DE_LOTE,
  OPCIONES_DE_CAUSA_DEL_LOTE,
  ayudaDeLaCausa,
  exigeConstanciaEscrita,
  opcionesDeOtraCausa,
} from './causas-de-fin';
import { OPCIONES_DE_CAUSA_DE_FIN } from './opciones-de-trabajador';

describe('despido indirecto', () => {
  it('tiene su opción con el texto acordado', () => {
    expect(OPCIONES_DE_CAUSA_DE_FIN.despido_indirecto).toBe(
      'Despido indirecto (el trabajador invoca una falta del patrono)',
    );
  });

  it('no es una causa del lote', () => {
    expect(CAUSAS_DE_LOTE).not.toContain('despido_indirecto');
    expect(OPCIONES_DE_CAUSA_DEL_LOTE.map((o) => o.valor)).not.toContain('despido_indirecto');
  });

  it('sí se ofrece como otra causa por persona', () => {
    expect(opcionesDeOtraCausa('fin_de_plazo_u_obra').map((o) => o.valor)).toContain('despido_indirecto');
  });

  it('no exige el escrito firmado y lleva su ayuda', () => {
    expect(exigeConstanciaEscrita('despido_indirecto')).toBe(false);
    expect(ayudaDeLaCausa('despido_indirecto')).toContain('CT arts. 79 y 80');
    expect(ayudaDeLaCausa('renuncia')).toBeNull();
  });
});
