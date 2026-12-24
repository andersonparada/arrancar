import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { contenidoDeBorrador, diaDelBorrador } from './borrador-del-dia';
import { diaGuardadoDePrueba } from './dia-guardado.soporte';
import { diaGuardadoEnEdicion } from './dia-guardado';
import * as edicion from './edicion-del-dia';
import { CORTE, LIMPIA, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';

/** «Corte» ya está inactiva: la pantalla no la ofrece, pero el día guardado la usa. */
const pantalla = { ...pantallaDePrueba(), diaId: 'dia', formas: [LIMPIA] };
const formas = porId([CORTE, LIMPIA]);

beforeEach(() => setActivePinia(createPinia()));

/** Se corrige, se cierra la página y se vuelve con «Seguir». */
function seguir(cambiar: (dia: edicion.DiaEnEdicion) => void, guardado = diaGuardadoDePrueba()) {
  const dia = diaGuardadoEnEdicion(pantalla, guardado);
  cambiar(dia);
  return diaDelBorrador(pantalla, contenidoDeBorrador(dia, formas), guardado);
}

describe('seguir el borrador de una corrección', () => {
  it('conserva la labor que hoy está inactiva y lo que ya está en una planilla', () => {
    const dia = seguir((d) => (d.tarjetas[0]!.dondeTexto = 'Lote 3'));

    expect(dia.tarjetas.map((t) => t.formaDeLaborId)).toEqual(['corte']);
    expect(dia.tarjetas[0]!.renglones.map((r) => [r.ref, Number(r.cantidad)])).toEqual([
      ['ana', 7],
      ['beto', 9],
    ]);
    expect(dia.personas.find((p) => p.ref === 'beto')!.candado).toContain('En la planilla del');
  });

  it('respeta lo que se cambió en quien no está en una planilla', () => {
    const dia = seguir((d) => {
      d.tarjetas[0]!.renglones[0]!.cantidad = '8';
      edicion.ponerMedioDia(
        d,
        d.personas.find((p) => p.ref === 'ana')!,
        true,
      );
    });

    expect(Number(dia.tarjetas[0]!.renglones[0]!.cantidad)).toBe(8);
    expect(dia.personas.find((p) => p.ref === 'ana')!.medioDia).toBe(true);
    expect(dia.personas.find((p) => p.ref === 'dora')!.situacion).toBeNull();
  });

  it('si quedó en una planilla después del borrador, vuelve lo guardado', () => {
    const libre = diaGuardadoDePrueba({
      personas: diaGuardadoDePrueba().personas.map((p) => ({ ...p, enPlanilla: null })),
    });
    const borrador = diaGuardadoEnEdicion(pantalla, libre);
    edicion.quitarTarjeta(borrador, 1);
    edicion.marcar(
      borrador,
      borrador.personas.find((p) => p.ref === 'beto')!,
      'falto',
    );

    const dia = diaDelBorrador(pantalla, contenidoDeBorrador(borrador, formas), diaGuardadoDePrueba());

    expect(dia.personas.find((p) => p.ref === 'beto')!.situacion).toBe('presente');
    expect(dia.tarjetas[0]!.renglones.map((r) => r.ref)).toEqual(['beto']);
  });

  it('con «Total del grupo» sin cambios recupera lo repartido', () => {
    const base = diaGuardadoDePrueba();
    const [corte] = base.tarjetas;
    const tarjetas = [{ ...corte!, modoDeCantidad: 'total_del_grupo' as const, totalDelGrupo: '16.00' }];

    const dia = seguir(() => undefined, { ...base, tarjetas });

    expect(dia.tarjetas[0]!.renglones.map((r) => Number(r.cantidad))).toEqual([7, 9]);
  });
});
