import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  AsignacionesEnMemoria,
  ContadorFijo,
  FechasAbiertasFijas,
  OrigenesEnMemoria,
  PorAsignarFijo,
  ReferenciasDeAsignacionesEnMemoria,
  lineaDePrueba,
} from '../../../pruebas/dobles-de-asignaciones.js';
import {
  ConfiguracionDeAsignacionesFija,
  FechaDeInicioContableFija,
  cicloDeAsignaciones,
} from '../../../pruebas/dobles-de-aviso-de-inicio.soporte.js';
import { AuxiliarEnMemoria, CiclosEnMemoria, FechaDeInicioFija } from '../../../pruebas/dobles-de-labores.js';
import { BolsaFija } from '../../../pruebas/dobles-de-repartos.js';
import { AVISO_ORIGEN_ANTERIOR_AL_INICIO } from '../../../dominio/avisos-de-asignacion.js';
import type { VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import { AsignarCosto } from './asignar-costo.js';
import type { DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

const operador = operadorDePrueba();
const RUBRO = '00000000-0000-4000-8000-0000000000b1';
const TODO: VistaDeAsignaciones = { verCostos: true, libro: 'permitido', bancos: 'permitido', contratos: 'permitido' };
/** El documento es del 2026-05-20 (`lineaDePrueba`). */
const LINEA = lineaDePrueba();
const CICLO = cicloDeAsignaciones(operador.empresaId);

function armar(cambios: Partial<DependenciasDeAsignaciones>): DependenciasDeAsignaciones {
  const asignaciones = new AsignacionesEnMemoria();
  return {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: new AuditoriaEnMemoria(),
    reloj: { hoy: async () => '2026-06-01' },
    correlativos: new CorrelativosEnMemoria(true),
    publicadorDeEventos: new PublicadorEventosEnMemoria(),
    ciclos: new CiclosEnMemoria([CICLO]),
    auxiliar: new AuxiliarEnMemoria(),
    repositorio: asignaciones,
    consultas: asignaciones,
    origenes: new OrigenesEnMemoria([LINEA], asignaciones),
    porAsignar: new PorAsignarFijo(),
    contador: new ContadorFijo(),
    fechas: new FechasAbiertasFijas(),
    fechaDeInicio: new FechaDeInicioFija(null),
    fechaDeInicioContable: new FechaDeInicioContableFija('2026-06-01'),
    configuracionDeAvisos: new ConfiguracionDeAsignacionesFija(true),
    referencias: new ReferenciasDeAsignacionesEnMemoria([RUBRO], []),
    bolsa: new BolsaFija(),
    ...cambios,
  };
}

async function avisosAlAsignar(dependencias: DependenciasDeAsignaciones) {
  const solicitud = {
    ...{ origen: 'linea_de_compra' as const, origenId: LINEA.id, cicloId: CICLO.id.valor, localidadId: null },
    ...{ rubroId: RUBRO, monto: '400.00', observaciones: null },
  };
  const asignacion = await new AsignarCosto(dependencias).ejecutar(operador, { solicitud, vista: TODO });
  return asignacion.avisos;
}

describe('aviso de un costo anterior al inicio de la contabilidad', () => {
  let dependencias: DependenciasDeAsignaciones;
  beforeEach(() => (dependencias = armar({})));

  it('con la clave encendida avisa con el texto fijo, sin bloquear', async () => {
    const avisos = await avisosAlAsignar(dependencias);

    expect(avisos).toEqual([
      { codigo: 'origen_anterior_al_inicio', mensaje: AVISO_ORIGEN_ANTERIOR_AL_INICIO, fechaOriginal: '2026-05-20' },
    ]);
    expect(AVISO_ORIGEN_ANTERIOR_AL_INICIO).toBe(
      'Este gasto es de antes de que empezara la contabilidad. Si el costo de este ciclo ya se cargó en la apertura, no lo asigne de nuevo',
    );
  });

  it('con la clave apagada no avisa', async () => {
    dependencias = armar({ configuracionDeAvisos: new ConfiguracionDeAsignacionesFija(false) });

    expect(await avisosAlAsignar(dependencias)).toEqual([]);
  });

  it('con Contabilidad apagada o la empresa sin inicio no avisa', async () => {
    dependencias = armar({ fechaDeInicioContable: new FechaDeInicioContableFija(null) });

    expect(await avisosAlAsignar(dependencias)).toEqual([]);
  });

  it('un documento del mismo día del inicio o posterior no avisa (la comparación es estricta)', async () => {
    dependencias = armar({ fechaDeInicioContable: new FechaDeInicioContableFija('2026-05-20') });

    expect(await avisosAlAsignar(dependencias)).toEqual([]);
  });
});
