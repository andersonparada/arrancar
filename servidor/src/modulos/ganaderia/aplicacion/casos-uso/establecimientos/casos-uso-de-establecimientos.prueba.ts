import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CueInvalido, EstablecimientoInvalido } from '../../../dominio/establecimiento.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { EspecieNoHabilitada } from '../../../dominio/habilitacion-de-especies.js';
import { ConfiguracionDeGanaderiaFija } from '../../../pruebas/dobles-de-ganaderia.js';
import { EstablecimientosEnMemoria } from '../../../pruebas/dobles-de-establecimientos.js';
import type { LocalidadesVisibles, TercerosDeLaCuenta } from '../../puertos/referencias-de-establecimientos.js';
import type { SolicitudDeEstablecimiento } from '../../dto/establecimiento.dto.js';
import { ActualizarEstablecimiento } from './actualizar-establecimiento.js';
import { CrearEstablecimiento } from './crear-establecimiento.js';
import { EliminarEstablecimiento } from './eliminar-establecimiento.js';
import { ListarEstablecimientos } from './listar-establecimientos.js';
import { ObtenerEstablecimiento } from './obtener-establecimiento.js';

const operador = operadorDePrueba();
const LOCALIDAD = randomUUID();
const TERCERO = randomUUID();

const localidades: LocalidadesVisibles = {
  exigir: async (id) => {
    if (id !== LOCALIDAD) throw new RecursoNoEncontrado('La localidad');
  },
  listar: async () => [{ id: LOCALIDAD, codigo: 'FIN-1', nombre: 'Finca' }],
};

const terceros: TercerosDeLaCuenta = {
  nombreDe: async (id) => {
    if (id !== TERCERO) throw new RecursoNoEncontrado('El tercero');
    return 'Agropecuaria La Esperanza';
  },
};

const solicitud = (cambios: Partial<SolicitudDeEstablecimiento> = {}): SolicitudDeEstablecimiento => ({
  localidadId: LOCALIDAD,
  cue: '1234567890123',
  inscritoEnMaga: true,
  fechaDeInscripcion: '2026-01-15',
  georreferenciadoAnteSat: false,
  tenencia: 'propia',
  titularId: null,
  titular: null,
  especies: ['bovino'],
  observaciones: null,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new EstablecimientosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    reloj: new RelojFijo('2026-09-29'),
    configuracion: new ConfiguracionDeGanaderiaFija(['bovino']),
    localidades,
    terceros,
  };
  return {
    listar: new ListarEstablecimientos(dependencias),
    obtener: new ObtenerEstablecimiento(dependencias),
    crear: new CrearEstablecimiento(dependencias),
    actualizar: new ActualizarEstablecimiento(dependencias),
    eliminar: new EliminarEstablecimiento(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('establecimientos', () => {
  it('registra un establecimiento y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      establecimientoId: creado.id,
      solicitud: solicitud({ cue: '9999999999999', observaciones: 'Cambió el CUE' }),
    });

    expect(cambiado).toMatchObject({ cue: '9999999999999', observaciones: 'Cambió el CUE' });
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('el CUE lleva 13 dígitos, o queda vacío', async () => {
    await expect(casos.crear.ejecutar(operador, solicitud({ cue: '123' }))).rejects.toThrow(CueInvalido);
    expect((await casos.crear.ejecutar(operador, solicitud({ cue: null }))).cue).toBeNull();
  });

  it('la inscripción en el MAGA y su fecha van juntas', async () => {
    const sinFecha = solicitud({ fechaDeInscripcion: null });
    const fechaSinInscripcion = solicitud({ inscritoEnMaga: false });

    await expect(casos.crear.ejecutar(operador, sinFecha)).rejects.toThrow(EstablecimientoInvalido);
    await expect(casos.crear.ejecutar(operador, fechaSinInscripcion)).rejects.toThrow(EstablecimientoInvalido);
  });

  it('la fecha de inscripción no puede ser futura', async () => {
    const futura = solicitud({ fechaDeInscripcion: '2026-10-01' });

    await expect(casos.crear.ejecutar(operador, futura)).rejects.toThrow(FechaFutura);
  });

  it('una finca arrendada o ajena necesita su titular, escrito o de Terceros', async () => {
    const sinTitular = solicitud({ tenencia: 'arrendada' });
    const escrito = await casos.crear.ejecutar(operador, solicitud({ tenencia: 'ajena', titular: 'Don Juan' }));

    await expect(casos.crear.ejecutar(operador, sinTitular)).rejects.toThrow(EstablecimientoInvalido);
    expect(escrito.titular).toBe('Don Juan');
  });

  it('el nombre del titular sale del tercero, nunca de lo que escribe el cliente', async () => {
    const creado = await casos.crear.ejecutar(
      operador,
      solicitud({ tenencia: 'arrendada', titularId: TERCERO, titular: 'Un nombre inventado' }),
    );

    expect(creado).toMatchObject({ titularId: TERCERO, titular: 'Agropecuaria La Esperanza' });
  });

  it('la localidad y el tercero que no se ven se tratan como inexistentes', async () => {
    const otraLocalidad = solicitud({ localidadId: randomUUID() });
    const otroTercero = solicitud({ tenencia: 'ajena', titularId: randomUUID() });

    await expect(casos.crear.ejecutar(operador, otraLocalidad)).rejects.toThrow(RecursoNoEncontrado);
    await expect(casos.crear.ejecutar(operador, otroTercero)).rejects.toThrow(RecursoNoEncontrado);
  });

  it('solo acepta las especies que la empresa maneja', async () => {
    await expect(casos.crear.ejecutar(operador, solicitud({ especies: ['bubalino'] }))).rejects.toThrow(
      EspecieNoHabilitada,
    );
    await expect(casos.crear.ejecutar(operador, solicitud({ especies: ['bovino', 'bovino'] }))).rejects.toThrow(
      EstablecimientoInvalido,
    );
  });

  it('elimina un establecimiento y queda en la auditoría con cómo estaba', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(await casos.listar.ejecutar(operador)).toEqual([]);
    expect(auditoria.entradas).toEqual([
      { recurso: 'ganaderia.establecimientos', registroId: creado.id, accion: 'eliminar', anterior: creado },
    ]);
  });
});
