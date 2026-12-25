import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { CostoDeTarjeta } from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { cicloDePrueba } from '../../../pruebas/ciclo-de-prueba.soporte.js';
import type { CostoDePlanillaGuardado, CostoDePlanillaNuevo } from '../../puertos/costos-de-planilla.js';
import type { FilaNuevaDelAuxiliar } from '../../puertos/labores.js';
import { AnularCostoDePlanilla } from './anular-costo-de-planilla.js';
import { AsignarCostoDePlanilla } from './asignar-costo-de-planilla.js';
import type { DependenciasDelCostoDePlanilla } from './dependencias.js';

const operador = operadorDePrueba();
const tarjeta: CostoDeTarjeta = {
  laborDelDiaId: 'deshije',
  localidadId: 'finca',
  fechaDelTrabajo: '2026-05-11',
  comun: false,
  salarialCentavos: 1000,
  cargasCentavos: 200,
  sinIgssCentavos: 0,
  liberacionesCentavos: 100,
};
const comun: CostoDeTarjeta = { ...tarjeta, laborDelDiaId: 'cerco', comun: true };

let ciclo: Ciclo;
let guardados: CostoDePlanillaGuardado[];
let auxiliar: FilaNuevaDelAuxiliar[];
let eventos: PublicadorEventosEnMemoria;
let auditoria: AuditoriaEnMemoria;
let saldoDeLaBolsa: number;
/** Cargos de fincas que quien anula no ve. */
let ocultos: number;

function dependencias(): DependenciasDelCostoDePlanilla {
  const labor = { rubroId: 'mano-de-obra', parcelaId: null };
  return {
    costos: {
      laboresDe: async (ids) =>
        ids.includes('deshije')
          ? [
              {
                ...labor,
                id: 'l1',
                laborDelDiaId: 'deshije',
                cicloId: ciclo.id.valor,
                localidadId: 'finca',
                jornales: 2,
              },
            ]
          : [],
      labor: async () => labor,
      agregar: async (costo: CostoDePlanillaNuevo) => {
        const id = `c${guardados.length + 1}`;
        guardados.push({ ...costo, id });
        return id;
      },
      cargosVigentes: async () => guardados.filter(({ tipo }) => tipo === 'cargo'),
      contarCargosVigentes: async () => guardados.filter(({ tipo }) => tipo === 'cargo').length + ocultos,
      estaEnElAuxiliar: async (id) => auxiliar.some((fila) => fila.origenId === id && !fila.esReversa),
      enVariacion: async () => [],
    },
    ciclos: { buscarBloqueando: async () => ciclo, guardar: async () => {} } as never,
    auxiliar: { agregar: async (fila: FilaNuevaDelAuxiliar) => void auxiliar.push(fila) } as never,
    bolsa: { bloquear: async () => {}, hayRepartosDesde: async () => false, saldoCentavos: async () => saldoDeLaBolsa },
    auditoria,
    publicadorDeEventos: eventos,
  };
}

const asignar = (tarjetas: CostoDeTarjeta[]) =>
  new AsignarCostoDePlanilla(dependencias()).ejecutar(operador, {
    planillaId: 'p',
    fecha: '2026-05-17',
    tarjetas,
  });
const anular = () =>
  new AnularCostoDePlanilla(dependencias()).ejecutar(operador, { planillaId: 'p', fecha: '2026-05-20' });

beforeEach(() => {
  ciclo = cicloDePrueba(operador.empresaId);
  guardados = [];
  auxiliar = [];
  eventos = new PublicadorEventosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  saldoDeLaBolsa = 0;
  ocultos = 0;
});

describe('el costo de una planilla en Cultivos', () => {
  it('carga la siembra al auxiliar, lo común a la bolsa, e informa las dos', async () => {
    await asignar([tarjeta, comun]);

    expect(auxiliar).toEqual([expect.objectContaining({ origen: 'planilla', origenId: 'c1', montoCentavos: 1100 })]);
    expect(guardados.map((c) => [c.laborDelDiaId, c.cicloId === null])).toEqual([
      ['deshije', false],
      ['cerco', true],
    ]);
    expect(JSON.stringify(eventos.publicados)).toContain('"aBolsa":true,"aVariacion":false,"montoCentavos":1100');
  });

  it('una tarjeta de siembra sin labor visible detiene la aprobación', async () => {
    await expect(asignar([{ ...tarjeta, laborDelDiaId: 'otra' }])).rejects.toMatchObject({
      codigo: 'labor_de_la_planilla_no_visible',
    });
  });

  it('al anular agrega la fila contraria y lo audita', async () => {
    await asignar([tarjeta]);

    await anular();

    expect(auxiliar[1]).toMatchObject({ origenId: 'c1', montoCentavos: -1100, esReversa: true, fecha: '2026-05-20' });
    expect(guardados[1]).toMatchObject({ tipo: 'reversa' });
    expect(JSON.stringify(auditoria)).toContain('cultivos.costos-de-planilla');
  });

  it('no anula nada si no ve todos los cargos de la planilla, ni cuando no ve ninguno', async () => {
    await asignar([tarjeta]);
    ocultos = 1;
    await expect(anular()).rejects.toMatchObject({ codigo: 'costo_de_la_planilla_no_visible' });

    guardados = [];
    await expect(anular()).rejects.toMatchObject({ codigo: 'costo_de_la_planilla_no_visible' });
    expect(auxiliar).toHaveLength(1);
  });

  it('no anula si lo que fue a la bolsa ya se repartió', async () => {
    await asignar([comun]);
    saldoDeLaBolsa = -1100;

    await expect(anular()).rejects.toMatchObject({ codigo: 'bolsa_sin_saldo' });
  });

  describe('con la siembra ya cerrada', () => {
    const cerrar = () => ciclo.cerrar('2026-05-12');
    const reclasificadas = () =>
      eventos.publicados.filter(({ nombre }) => nombre === 'cultivos.costo_de_planilla_reclasificado');

    it('paga igual: el costo va a variación y no entra al auxiliar', async () => {
      cerrar();

      const respuesta = await asignar([tarjeta, comun]);

      expect(respuesta.siembrasCerradas).toEqual([ciclo.instantanea().nombre]);
      expect(auxiliar).toEqual([]);
      expect(guardados.map((c) => c.tratamiento)).toEqual(['a_variacion', 'al_ciclo']);
      expect(JSON.stringify(eventos.publicados)).toContain('"aVariacion":true,"montoCentavos":1100');
    });

    it('al anular lo que entró antes del cierre, la contraria va a variación y la siembra no cambia', async () => {
      await asignar([tarjeta]);
      cerrar();

      await anular();

      expect(auxiliar).toHaveLength(1);
      expect(guardados[1]).toMatchObject({ tipo: 'reversa', tratamiento: 'a_variacion' });
      expect(reclasificadas()).toHaveLength(1);
      expect(JSON.stringify(reclasificadas())).toContain('"aVariacion":false,"montoCentavos":1100');
    });

    it('al anular lo que ya iba a variación no reclasifica nada', async () => {
      cerrar();
      await asignar([tarjeta]);

      await anular();

      expect(auxiliar).toEqual([]);
      expect(guardados[1]).toMatchObject({ tratamiento: 'a_variacion' });
      expect(reclasificadas()).toEqual([]);
    });
  });
});
