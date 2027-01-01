import { beforeEach, describe, expect, it } from 'vitest';
import {
  CorrelativosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import { PlanillasEnMemoria } from '../../../pruebas/dobles-de-planillas.js';
import { GruposDePagoEnMemoria } from '../../../pruebas/dobles-de-grupos-de-pago.js';
import { CrearPlanilla } from './crear-planilla.js';
import { SugerirPlanilla } from './sugerir-planilla.js';

const operador = operadorDePrueba();
let planillas: PlanillasEnMemoria;
let grupos: GruposDePagoEnMemoria;
let grupoId: string;

const dependencias = () => ({
  unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
  reloj: new RelojFijo('2026-03-04'),
  correlativos: new CorrelativosEnMemoria(true),
  planillas,
  consultas: planillas,
  grupos,
  pagoDeVacaciones: { proponer: async () => '2026-01-02' },
  desdeElInicio: { exigir: async () => {} },
  cargaInicial: { obtener: async () => ({ fechaDeInicio: '2026-02-02', cerrada: false }) },
});

const sugerir = () => new SugerirPlanilla(dependencias()).ejecutar(operador, grupoId);

beforeEach(async () => {
  planillas = new PlanillasEnMemoria();
  grupos = new GruposDePagoEnMemoria();
  const grupo = GrupoDePago.crear(Identificador.desde(operador.empresaId), {
    codigo: 'G-1',
    nombre: 'Grupo',
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  await grupos.agregar(grupo);
  grupoId = grupo.id.valor;
});

describe('sugerir la primera planilla de un grupo', () => {
  it('propone el período del día anotado más antiguo desde el inicio de la empresa', async () => {
    planillas.diasAnotados.push(
      { grupoDePagoId: grupoId, fecha: '2026-02-24' },
      { grupoDePagoId: grupoId, fecha: '2026-02-11' },
      { grupoDePagoId: grupoId, fecha: '2026-01-20' },
    );

    expect(await sugerir()).toMatchObject({
      desde: '2026-02-09',
      hasta: '2026-02-15',
      primeraDelGrupo: true,
      primerDiaAnotado: '2026-02-11',
    });
  });

  it('con planillas ya hechas sigue a la última aunque queden días viejos', async () => {
    planillas.diasAnotados.push({ grupoDePagoId: grupoId, fecha: '2026-02-11' });
    await new CrearPlanilla(dependencias() as never).ejecutar(
      operador,
      { grupoDePagoId: grupoId, desde: '2026-03-02', hasta: '2026-03-08' },
      { verMontos: true },
    );

    expect(await sugerir()).toMatchObject({ desde: '2026-03-09', primeraDelGrupo: false, primerDiaAnotado: null });
  });
});
