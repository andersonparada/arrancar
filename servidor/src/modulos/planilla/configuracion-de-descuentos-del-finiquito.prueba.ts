import { describe, expect, it } from 'vitest';
import { configuracionDePlanilla } from './configuracion.js';

const CLAVES = [
  'planilla.finiquito.saldo_de_anticipos',
  'planilla.finiquito.anticipo_contra_aguinaldo_y_bono14',
  'planilla.finiquito.limite_de_voluntarios_pct',
  'planilla.embargos.al_terminar_la_relacion',
  'planilla.embargos.dias_para_salario_equivalente',
];

const definicion = (clave: string) => {
  const encontrada = configuracionDePlanilla.find((c) => c.clave === clave);
  if (encontrada === undefined) throw new Error(`No hay ${clave}`);
  return encontrada;
};

describe('configuración de los descuentos del finiquito (PL-8f)', () => {
  it('declara las cinco claves, auditadas y solo en los niveles empresa e instalación', () => {
    for (const clave of CLAVES) {
      expect(definicion(clave), clave).toMatchObject({
        auditada: true,
        publica: false,
        niveles: ['empresa', 'instalacion'],
      });
    }
  });

  it('predeterminados: descontar el saldo, con autorización, el tope de ley y conservar el embargo', () => {
    expect(CLAVES.map((clave) => definicion(clave).predeterminado)).toEqual([
      'descontar',
      'con_autorizacion',
      null,
      'conservar',
      30,
    ]);
  });

  it('el límite de voluntarios admite nulo o un porcentaje entre 0 y 100, no cero ni más de 100', () => {
    const { esquema } = definicion('planilla.finiquito.limite_de_voluntarios_pct');

    expect(esquema.safeParse(null).success).toBe(true);
    expect(esquema.safeParse(20).success).toBe(true);
    expect(esquema.safeParse(0).success).toBe(false);
    expect(esquema.safeParse(100.5).success).toBe(false);
  });
});
