import { describe, expect, it } from 'vitest';
import { ajustarLinea, type LineaGuardada } from '../ajuste-de-linea.js';
import { entradaDeEjemplo, montoDe, reciboDe } from './entrada-de-ejemplo.soporte.js';
import { recalcularDependientes } from './recalculo.js';

const MOTIVO = 'Corrección del sueldo pactado';

/** El recibo de ejemplo (sueldo de Q4,000) como lo guardaría la base: con identificador y sin ajustes. */
function reciboGuardado(): LineaGuardada[] {
  return reciboDe(entradaDeEjemplo()).lineas.map((linea, i) => ({ ...linea, id: `l${i}`, motivoDeAjuste: null }));
}

const idDe = (lineas: readonly LineaGuardada[], codigo: string): string => lineas.find((l) => l.codigo === codigo)!.id;

describe('ajustar una línea recalcula lo que depende de ella (§24)', () => {
  const entrada = entradaDeEjemplo();
  const lineas = reciboGuardado();
  const ajuste = ajustarLinea(lineas, { lineaId: idDe(lineas, 'SUELDO'), monto: 450_000, motivo: MOTIVO }, (c) =>
    recalcularDependientes(entrada, c),
  );
  const nuevo = (codigo: string) => ajuste.lineas.filter((l) => l.codigo === codigo).reduce((s, l) => s + l.monto, 0);

  it('la cuota laboral, los aportes y las provisiones concuerdan con la base nueva', () => {
    expect(ajuste.bases.seguridadSocial).toBe(450_000);
    expect(nuevo('IGSS_LABORAL')).toBe(21_735);
    expect(nuevo('IGSS_PATRONAL')).toBe(48_015);
    expect(nuevo('IRTRA')).toBe(4_500);
    expect(nuevo('INTECAP')).toBe(4_500);
    expect(ajuste.totales.aportes).toBe(48_015 + 4_500 + 4_500);
  });

  it('no deja líneas repetidas y conserva los identificadores de las que ya existían', () => {
    expect(ajuste.lineas.filter((l) => l.codigo === 'IGSS_LABORAL')).toHaveLength(1);
    expect(idDe(ajuste.lineas, 'IGSS_LABORAL')).toBe(idDe(lineas, 'IGSS_LABORAL'));
    expect(new Set(ajuste.lineas.map((l) => l.id)).size).toBe(ajuste.lineas.length);
  });

  it('da lo mismo que calcular el recibo con ese sueldo desde cero', () => {
    const base = reciboDe(
      entradaDeEjemplo({
        tramos: [{ ...entrada.tramos[0]!, condicion: { ...entrada.tramos[0]!.condicion, salarioBase: 450_000 } }],
      }),
    );

    expect(ajuste.totales.neto).toBe(base.neto);
    expect(montoDe(base, 'IGSS_LABORAL')).toBe(nuevo('IGSS_LABORAL'));
    expect(ajuste.totales.provisiones).toBe(base.provisiones);
  });

  it('un ajuste manual anterior de una cuota queda fijo al ajustar otra línea', () => {
    const conCuota = ajustarLinea(lineas, { lineaId: idDe(lineas, 'IGSS_LABORAL'), monto: 20_000, motivo: MOTIVO });
    const despues = ajustarLinea(
      conCuota.lineas,
      { lineaId: idDe(lineas, 'SUELDO'), monto: 450_000, motivo: MOTIVO },
      (c) => recalcularDependientes(entrada, c),
    );

    expect(despues.lineas.find((l) => l.codigo === 'IGSS_LABORAL')).toMatchObject({
      monto: 20_000,
      origen: 'ajuste_manual',
    });
    expect(despues.lineas.filter((l) => l.codigo === 'IGSS_LABORAL')).toHaveLength(1);
  });

  it('revisa de nuevo el salario bajo el mínimo con las líneas nuevas', () => {
    const conMinimo = entradaDeEjemplo({ minimoDiario: 13_158, minimoMensual: 400_228 });
    const bajo = ajustarLinea(lineas, { lineaId: idDe(lineas, 'SUELDO'), monto: 100_000, motivo: MOTIVO }, (c) =>
      recalcularDependientes(conMinimo, c),
    );

    expect(bajo.bajoElMinimo).toBe(true);
    expect(ajuste.bajoElMinimo).toBe(false);
  });
});
