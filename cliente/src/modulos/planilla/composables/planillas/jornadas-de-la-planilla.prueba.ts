import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { JornadaPendiente, JornadasDeLaPlanilla } from '../../servicios/planillas.api';
import {
  avisosAlAprobar,
  cuantasPendientes,
  detieneLaAprobacion,
  quedanSinCobrar,
  textoDeLasQueNoCobran,
} from './jornadas-de-la-planilla';
import { datosDeAprobacion, motivosPedidos, problemasDeAprobacion, aprobacionCerrada } from './edicion-de-planilla';
import { pestanasDeLaPlanilla } from './pestanas-de-planilla';
import { textoDelCambio } from './cambios-de-la-ficha';
import type { CambioDeLaFicha } from '../../servicios/planillas.api';

const datos = (
  pendiente: JornadaPendiente['pendiente'],
  alAprobar: JornadasDeLaPlanilla['alAprobar'] = 'bloquear',
): JornadasDeLaPlanilla => ({
  alAprobar,
  fueraDeSuAlcance: 0,
  jornadas: [{ jornadaId: 'j', cuadrilla: 'Carga', fecha: '2026-12-15', personas: 3, pendiente, seVe: true }],
});

describe('jornadas de cuadrilla en la planilla', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('detiene según la clase de pendiente y la configuración', () => {
    expect(detieneLaAprobacion(datos('sin_repartir'))).toBe(true);
    expect(detieneLaAprobacion(datos('sin_repartir', 'avisar'))).toBe(false);
    expect(detieneLaAprobacion(datos('sin_calcular', 'avisar'))).toBe(true);
    expect(detieneLaAprobacion(datos('sin_repartir_anterior'))).toBe(false);
    expect(detieneLaAprobacion(null)).toBe(false);
  });

  it('con «avisar» pide el motivo y lo manda; con «bloquear» no lo pide', () => {
    const pedidos = motivosPedidos(null, datos('sin_repartir', 'avisar'));
    expect(motivosPedidos(null, datos('sin_repartir')).jornadasSinRepartir).toBe(false);
    expect(problemasDeAprobacion(aprobacionCerrada(), pedidos).motivoJornadasSinRepartir).toBeDefined();
    const edicion = { ...aprobacionCerrada(), motivoJornadasSinRepartir: ' Se pagan el viernes ' };
    expect(datosDeAprobacion(edicion, pedidos).motivoJornadasSinRepartir).toBe('Se pagan el viernes');
    expect(quedanSinCobrar(datos('sin_repartir'))).toHaveLength(1);
  });

  it('lo que dice de quienes no cobran depende de lo configurado', () => {
    expect(textoDeLasQueNoCobran('bloquear')).toContain('no se aprueba hasta repartir');
    expect(textoDeLasQueNoCobran('bloquear')).not.toContain('complementaria');
    expect(textoDeLasQueNoCobran('avisar')).toContain('complementaria');
  });

  it('cuenta también las que no se ven, sin nombrarlas', () => {
    const conOcultas = { ...datos('sin_repartir'), fueraDeSuAlcance: 2 };
    expect(cuantasPendientes(conOcultas)).toBe(3);
    expect(avisosAlAprobar(conOcultas).at(-1)?.texto).toContain('2 jornada(s)');
  });

  it('la pestaña sale solo si hay pendientes', () => {
    const base = { recibos: 1, novedades: 0, porRevisar: 0, veNovedades: false };
    const claves = (jornadas: number) => pestanasDeLaPlanilla({ ...base, jornadas }).map((p) => p.clave);
    expect(claves(0)).not.toContain('jornadas');
    expect(claves(2)).toContain('jornadas');
  });

  it('un reparto dice la cuadrilla, las personas y las altas', () => {
    const reparto = { cuadrilla: 'Carga norte', fecha: '2026-12-15', personas: 12, altas: 3 };
    const texto = textoDelCambio({ papel: 'reparto_de_cuadrilla', reparto } as CambioDeLaFicha);
    expect(texto.sujeto).toBe('Carga norte');
    expect(texto.accion).toContain('12 persona(s), 3 dada(s) de alta');
  });
});
