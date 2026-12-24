import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { diaGuardadoDePrueba } from './dia-guardado.soporte';
import { diaGuardadoEnEdicion, formasDelDia, lineasDelDia, seEscribe } from './dia-guardado';
import * as edicion from './edicion-del-dia';
import { contenidoDelDia } from './envio-del-dia';
import { CORTE, LIMPIA, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';

const pantalla = { ...pantallaDePrueba(), diaId: 'dia' };
const formas = porId([CORTE, LIMPIA]);

beforeEach(() => setActivePinia(createPinia()));

describe('corregir un día guardado', () => {
  it('reenviarlo sin tocar manda lo mismo que está guardado, por nombre', () => {
    const dia = diaGuardadoEnEdicion(pantalla, diaGuardadoDePrueba());
    const { personas, tarjetas } = contenidoDelDia({ dia, formas });

    expect(personas.map((p) => p.trabajadorId)).toEqual(['ana', 'beto']);
    // Las cantidades se muestran y vuelven sin los decimales de sobra: es el mismo número.
    expect(tarjetas[0]!.renglones).toEqual([
      { persona: 'ana', parte: null, horas: null, cantidad: '7' },
      { persona: 'beto', parte: null, horas: null, cantidad: '9' },
    ]);
  });

  it('quien ya está en una planilla no se puede cambiar, ni quitar su labor', () => {
    const dia = diaGuardadoEnEdicion(pantalla, diaGuardadoDePrueba());
    const beto = dia.personas.find((p) => p.ref === 'beto')!;

    edicion.marcar(dia, beto, 'falto');
    edicion.ponerMedioDia(dia, beto, true);
    edicion.quitarTarjeta(dia, 1);

    expect(beto).toMatchObject({ situacion: 'presente', medioDia: false });
    expect(beto.candado).toContain('En la planilla del');
    expect(dia.tarjetas).toHaveLength(1);
  });

  it('quien se quita del día no viaja ni queda en sus labores', () => {
    const dia = diaGuardadoEnEdicion(pantalla, diaGuardadoDePrueba());

    edicion.sacarDelDia(
      dia,
      dia.personas.find((p) => p.ref === 'ana')!,
    );
    const { personas, tarjetas } = contenidoDelDia({ dia, formas });

    expect(personas.map((p) => p.ref)).toEqual(['beto']);
    expect(tarjetas[0]!.renglones.map((r) => r.persona)).toEqual(['beto']);
  });

  it('las demás de la propuesta quedan sin marcar, para poder agregarlas', () => {
    const dia = diaGuardadoEnEdicion(pantalla, diaGuardadoDePrueba());

    expect(dia.personas.find((p) => p.ref === 'dora')!.situacion).toBeNull();
  });

  it('la labor que ya no se ofrece sigue teniendo su forma', () => {
    const guardado = diaGuardadoDePrueba();
    const sinCorte = { ...pantalla, formas: [LIMPIA] };

    expect(formasDelDia(sinCorte, guardado).map((f) => f.forma)).toEqual(['dia', 'destajo']);
  });

  it('solo se escribe con permiso y viendo a todas las personas', () => {
    expect(seEscribe(pantalla, diaGuardadoDePrueba(), true)).toBe(true);
    expect(seEscribe(pantalla, diaGuardadoDePrueba(), false)).toBe(false);
    expect(seEscribe(pantalla, diaGuardadoDePrueba({ personasQueNoVe: 2 }), true)).toBe(false);
    expect(seEscribe({ ...pantalla, diaId: null }, null, false)).toBe(true);
    expect(seEscribe({ ...pantalla, diaId: null, hayJornada: true }, null, true)).toBe(false);
  });

  it('se lee en líneas, sin dinero', () => {
    expect(lineasDelDia(diaGuardadoDePrueba())).toEqual({
      personas: ['ana: vino', 'beto: vino'],
      labores: ['Corte: ana 7, beto 9'],
    });
  });
});
