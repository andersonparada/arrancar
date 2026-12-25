import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DATOS_PATRONALES_POR_OMISION, DatosPatronalesInvalidos } from '../../../dominio/datos-patronales.js';
import { DatosPatronalesEnMemoria } from '../../../pruebas/dobles-de-datos-patronales.js';
import { GuardarDatosPatronales } from './guardar-datos-patronales.js';
import { ObtenerDatosPatronales } from './obtener-datos-patronales.js';

const operador = operadorDePrueba();

const inscrita = {
  ...DATOS_PATRONALES_POR_OMISION,
  estadoDeInscripcion: 'inscrita' as const,
  numeroPatronal: '123456',
  fechaDeInscripcion: '2024-03-01',
};

let repositorio: DatosPatronalesEnMemoria;
let auditoria: AuditoriaEnMemoria;
let obtener: ObtenerDatosPatronales;
let guardar: GuardarDatosPatronales;
let hayTrabajadores: boolean;

beforeEach(() => {
  repositorio = new DatosPatronalesEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  hayTrabajadores = true;
  const trabajadores = { hayActivos: async () => hayTrabajadores };
  const reserva = { avisos: async () => [] };
  const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
  const dependencias = { unidadDeTrabajo, repositorio, auditoria, trabajadores, reserva };
  obtener = new ObtenerDatosPatronales(dependencias);
  guardar = new GuardarDatosPatronales(dependencias);
});

describe('datos patronales', () => {
  it('sin registrar, devuelve los de omisión con el aviso de empresa no inscrita', async () => {
    const datos = await obtener.ejecutar(operador);

    expect(datos).toMatchObject({ registrados: false, estadoDeInscripcion: 'no_inscrita' });
    expect(datos.avisos.map(({ codigo }) => codigo)).toEqual(['empresa_no_inscrita_en_igss']);
  });

  it('sin trabajadores activos no avisa de la inscripción: no hay a quién afiliar', async () => {
    hayTrabajadores = false;

    const datos = await obtener.ejecutar(operador);

    expect(datos).toMatchObject({ registrados: false, estadoDeInscripcion: 'no_inscrita', avisos: [] });
  });

  it('guarda los datos de una empresa inscrita, sin avisos', async () => {
    const guardados = await guardar.ejecutar(operador, inscrita);

    expect(guardados).toMatchObject({ registrados: true, numeroPatronal: '123456', avisos: [] });
    expect(await obtener.ejecutar(operador)).toEqual(guardados);
  });

  it('en trámite avisa que falta el número patronal', async () => {
    const guardados = await guardar.ejecutar(operador, {
      ...DATOS_PATRONALES_POR_OMISION,
      estadoDeInscripcion: 'en_tramite',
      fechaDeTramite: '2026-11-20',
    });

    expect(guardados.avisos.map(({ codigo }) => codigo)).toEqual(['inscripcion_en_tramite']);
  });

  it('a una empresa agrícola que paga IRTRA le avisa, aun sin trabajadores', async () => {
    hayTrabajadores = false;

    const guardados = await guardar.ejecutar(operador, { ...inscrita, actividadPredeterminada: 'agricola' });

    expect(guardados.avisos.map(({ codigo }) => codigo)).toEqual(['actividad_agricola_con_irtra']);
  });

  it('cada cambio queda en la auditoría con el antes y el después', async () => {
    const antes = await obtener.ejecutar(operador);

    const despues = await guardar.ejecutar(operador, inscrita);

    expect(auditoria.entradas).toEqual([
      {
        recurso: 'planilla.datos-patronales',
        registroId: operador.empresaId,
        accion: 'corregir',
        anterior: { antes, despues },
      },
    ]);
  });

  it('un dato inválido no se guarda ni se audita', async () => {
    await expect(guardar.ejecutar(operador, { ...inscrita, numeroPatronal: null })).rejects.toThrow(
      DatosPatronalesInvalidos,
    );

    expect(repositorio.guardados).toBeNull();
    expect(auditoria.entradas).toEqual([]);
  });
});
