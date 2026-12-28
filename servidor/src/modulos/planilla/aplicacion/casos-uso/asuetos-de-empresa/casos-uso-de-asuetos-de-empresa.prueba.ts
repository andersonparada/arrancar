import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { LocalidadInactiva } from '../../../dominio/errores.js';
import { AsuetoDeEmpresaInvalido, AsuetoDeEmpresaUsado } from '../../../dominio/asueto-de-empresa.js';
import { AVISO_DE_ASUETO_EN_DESCANSO, avisoDeYaConcedido } from './aviso-de-descanso.js';
import { AsuetosDeEmpresaEnMemoria } from '../../../pruebas/dobles-de-asuetos-de-empresa.js';
import type { SolicitudDeAsuetoDeEmpresa } from '../../dto/asueto-de-empresa.dto.js';
import { ActualizarAsuetoDeEmpresa } from './actualizar-asueto-de-empresa.js';
import { AVISO_DE_CONDICION_ADQUIRIDA } from './avisos-de-asueto-de-empresa.js';
import { CrearAsuetoDeEmpresa } from './crear-asueto-de-empresa.js';
import { EliminarAsuetoDeEmpresa } from './eliminar-asueto-de-empresa.js';
import { ListarAsuetosDeEmpresa } from './listar-asuetos-de-empresa.js';
import { ObtenerAsuetoDeEmpresa } from './obtener-asueto-de-empresa.js';

const operador = operadorDePrueba();
const LOCALIDAD = randomUUID();
const LOCALIDAD_INACTIVA = randomUUID();

const solicitud = (cambios: Partial<SolicitudDeAsuetoDeEmpresa> = {}): SolicitudDeAsuetoDeEmpresa => ({
  localidadId: LOCALIDAD,
  nombre: 'Feria de San Juan',
  repeticion: 'anual',
  mes: 6,
  dia: 24,
  fecha: null,
  medioDia: false,
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let registros: AsuetosDeEmpresaEnMemoria;

function casosDeUso() {
  registros = new AsuetosDeEmpresaEnMemoria(
    new Map([
      [LOCALIDAD, true],
      [LOCALIDAD_INACTIVA, false],
    ]),
  );
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    reloj: { hoy: async () => '2026-06-30' },
    diasDeLaSemana: async () => 6,
    asuetosDeLey: async (anio: number) => [
      { fecha: `${anio}-12-25`, nombre: 'Navidad', medioDia: false, aplicaA: 'todos' as const, origen: 'ley' as const },
    ],
  };
  return {
    listar: new ListarAsuetosDeEmpresa(dependencias),
    obtener: new ObtenerAsuetoDeEmpresa(dependencias),
    crear: new CrearAsuetoDeEmpresa(dependencias),
    actualizar: new ActualizarAsuetoDeEmpresa(dependencias),
    eliminar: new EliminarAsuetoDeEmpresa(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

/** El asueto recién registrado, sin los avisos de la respuesta. */
async function registrar(datos: SolicitudDeAsuetoDeEmpresa) {
  const { avisos: _, ...registrado } = await casos.crear.ejecutar(operador, datos);
  return registrado;
}

describe('asuetos de la empresa', () => {
  it('registra un asueto anual y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const { avisos, ...guardado } = creado;
    expect(avisos).toEqual([]);
    expect(await casos.listar.ejecutar(operador)).toEqual([guardado]);
  });

  it('registra un asueto de una sola fecha', async () => {
    const creado = await casos.crear.ejecutar(
      operador,
      solicitud({ repeticion: 'unica', mes: null, dia: null, fecha: '2026-04-02' }),
    );

    expect(creado).toMatchObject({ repeticion: 'unica', fecha: '2026-04-02', mes: null, dia: null });
  });

  it('cambia sus datos y deja la corrección en la auditoría con el antes y el después', async () => {
    const creado = await registrar(solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      asuetoDeEmpresaId: creado.id,
      solicitud: solicitud({ nombre: 'Feria patronal', dia: 25 }),
    });

    expect(cambiado).toMatchObject({ nombre: 'Feria patronal', dia: 25, avisos: [] });
    expect(auditoria.acciones()).toEqual(['planilla.asuetos-de-empresa:corregir']);
    const { avisos, ...despues } = cambiado;
    expect(auditoria.entradas[0]!.anterior).toEqual({ antes: creado, despues });
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin nombre', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(AsuetoDeEmpresaInvalido);
  });

  it.each([
    ['una anual sin mes ni día', { mes: null, dia: null }],
    ['una anual con fecha', { fecha: '2026-06-24' }],
    ['una anual el 31 de abril', { mes: 4, dia: 31 }],
    ['una anual el 29 de febrero', { mes: 2, dia: 29 }],
    ['una de una fecha sin fecha', { repeticion: 'unica' as const, mes: null, dia: null }],
    ['una de una fecha con mes y día', { repeticion: 'unica' as const, fecha: '2026-06-24' }],
    ['una de una fecha que no existe', { repeticion: 'unica' as const, mes: null, dia: null, fecha: '2026-02-30' }],
  ])('rechaza %s', async (_caso, cambios) => {
    await expect(casos.crear.ejecutar(operador, solicitud(cambios))).rejects.toThrow(AsuetoDeEmpresaInvalido);
  });

  it('no se registra en una localidad inactiva ni en una que no existe', async () => {
    await expect(casos.crear.ejecutar(operador, solicitud({ localidadId: LOCALIDAD_INACTIVA }))).rejects.toThrow(
      LocalidadInactiva,
    );
    await expect(casos.crear.ejecutar(operador, solicitud({ localidadId: randomUUID() }))).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });

  it('se inactiva sin perder sus datos y queda en la auditoría', async () => {
    const creado = await registrar(solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      asuetoDeEmpresaId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false, avisos: [] });
    expect(auditoria.acciones()).toEqual(['planilla.asuetos-de-empresa:inactivar']);
  });

  it('sin localidad rige en todas y no revisa localidades', async () => {
    const creado = await registrar(solicitud({ localidadId: null }));

    expect(creado).toMatchObject({ localidadId: null, localidadNombre: null });
  });

  it('avisa que puede ser condición adquirida al inactivar un asueto anual con más de un año', async () => {
    const creado = await registrar(solicitud());
    registros.antiguos.add(creado.id);

    const inactivo = await casos.actualizar.ejecutar(operador, {
      asuetoDeEmpresaId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo.avisos).toEqual([AVISO_DE_CONDICION_ADQUIRIDA]);
  });

  it('no avisa al inactivar uno reciente ni al inactivar uno de una sola fecha', async () => {
    const reciente = await casos.crear.ejecutar(operador, solicitud());
    const unico = await casos.crear.ejecutar(
      operador,
      solicitud({ repeticion: 'unica', mes: null, dia: null, fecha: '2026-04-02' }),
    );
    registros.antiguos.add(unico.id);

    const a = await casos.actualizar.ejecutar(operador, {
      asuetoDeEmpresaId: reciente.id,
      solicitud: solicitud({ activo: false }),
    });
    const b = await casos.actualizar.ejecutar(operador, {
      asuetoDeEmpresaId: unico.id,
      solicitud: solicitud({ repeticion: 'unica', mes: null, dia: null, fecha: '2026-04-02', activo: false }),
    });

    expect([a.avisos, b.avisos]).toEqual([[], []]);
  });

  it('se elimina y queda en la auditoría con cómo estaba', async () => {
    const creado = await registrar(solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(await casos.listar.ejecutar(operador)).toEqual([]);
    expect(auditoria.entradas).toEqual([
      { recurso: 'planilla.asuetos-de-empresa', registroId: creado.id, accion: 'eliminar', anterior: creado },
    ]);
  });

  it('avisa al registrarlo que cae en el descanso de quien gana por día', async () => {
    registros.anclas = ['2026-06-29'];

    const domingo = await casos.crear.ejecutar(operador, solicitud({ mes: 7, dia: 5 }));
    const lunes = await casos.crear.ejecutar(operador, solicitud({ mes: 7, dia: 6 }));

    expect(domingo.avisos).toEqual([AVISO_DE_ASUETO_EN_DESCANSO]);
    expect(lunes.avisos).toEqual([]);
  });

  it('el que ya pagó una planilla no se elimina ni cambia cuándo o dónde; el nombre sí', async () => {
    const creado = await registrar(solicitud());
    registros.usados.add(creado.id);
    const cambiar = (cambios: Partial<SolicitudDeAsuetoDeEmpresa>) =>
      casos.actualizar.ejecutar(operador, { asuetoDeEmpresaId: creado.id, solicitud: solicitud(cambios) });

    await expect(casos.eliminar.ejecutar(operador, creado.id)).rejects.toThrow(AsuetoDeEmpresaUsado);
    await expect(cambiar({ dia: 25 })).rejects.toThrow(AsuetoDeEmpresaUsado);
    await expect(cambiar({ medioDia: true })).rejects.toThrow(AsuetoDeEmpresaUsado);
    await expect(cambiar({ localidadId: null })).rejects.toThrow(AsuetoDeEmpresaUsado);
    expect((await cambiar({ nombre: 'Feria patronal' })).nombre).toBe('Feria patronal');
  });

  it('inactivar uno usado lo apaga de hoy en adelante; uno sin usar no vale para nada', async () => {
    const usado = await registrar(solicitud());
    const sinUsar = await registrar(solicitud({ dia: 26 }));
    registros.usados.add(usado.id);
    const inactivar = (id: string, cambios: Partial<SolicitudDeAsuetoDeEmpresa>) =>
      casos.actualizar.ejecutar(operador, {
        asuetoDeEmpresaId: id,
        solicitud: solicitud({ ...cambios, activo: false }),
      });

    await inactivar(usado.id, {});
    await inactivar(sinUsar.id, { dia: 26 });

    expect(registros.inactivoDesde(usado.id)).toBe('2026-06-30');
    expect(registros.inactivoDesde(sinUsar.id)).toBeNull();
  });
});

describe('el asueto en un día que ya lo es (QA-15)', () => {
  it('se guarda y avisa que se paga una sola vez', async () => {
    const navidad = await casos.crear.ejecutar(operador, solicitud({ mes: 12, dia: 25 }));

    expect(navidad.avisos).toContain(avisoDeYaConcedido('asueto de ley («Navidad»)'));
  });

  it('también con la fiesta de la localidad', async () => {
    registros.fiestas.set('2026-12-08', 'Feria patronal');

    const feria = await casos.crear.ejecutar(operador, solicitud({ mes: 12, dia: 8 }));

    expect(feria.avisos).toContain(avisoDeYaConcedido('la fiesta de la localidad («Feria patronal»)'));
  });
});
