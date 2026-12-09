import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CambioSinEfecto } from '../../../dominio/errores-de-animales.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { JornadaInvalida, type Jornada, type JornadaId } from '../../../dominio/jornada.js';
import { LocalidadesDePrueba, LotesEnMemoria, PertenenciasEnMemoria } from '../../../pruebas/dobles-de-lotes.js';
import type { JornadaDto, SolicitudDeJornada } from '../../dto/jornada.dto.js';
import type { ConsultasJornadas } from '../../puertos/consultas-jornadas.js';
import type { FuenteDeEventosDeJornada, PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { RepositorioJornadas } from '../../puertos/repositorio-jornadas.js';
import { CerrarJornada } from './cerrar-jornada.js';
import { CrearJornada } from './crear-jornada.js';
import type { DependenciasDeJornadas } from './dependencias-de-jornadas.js';
import { EliminarJornada } from './eliminar-jornada.js';
import { ObtenerJornada } from './obtener-jornada.js';

const operador = operadorDePrueba();

class JornadasEnMemoria implements RepositorioJornadas, ConsultasJornadas {
  readonly registros = new Map<string, Jornada>();

  async buscar(id: JornadaId) {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(jornada: Jornada) {
    this.registros.set(jornada.id.valor, jornada);
  }

  async guardar(jornada: Jornada) {
    this.registros.set(jornada.id.valor, jornada);
  }

  async eliminar(jornada: Jornada) {
    this.registros.delete(jornada.id.valor);
  }

  async listar(): Promise<JornadaDto[]> {
    return [...this.registros.values()].map((j) => this.dto(j));
  }

  async obtener(jornadaId: string): Promise<JornadaDto> {
    const jornada = this.registros.get(jornadaId);
    if (!jornada) throw new RecursoNoEncontrado('La jornada');
    return this.dto(jornada);
  }

  private dto(jornada: Jornada): JornadaDto {
    const { id, empresaId, ...datos } = jornada.instantanea();
    return { ...datos, id: id.valor, localidadNombre: 'Finca', loteNombre: null };
  }
}

/** Una clase de evento de la prueba (los pesajes de la jornada). */
class PesajesDePrueba implements FuenteDeEventosDeJornada {
  readonly recurso = 'ganaderia.pesajes';
  readonly permiso = 'ganaderia.pesajes.eliminar';
  eliminados = false;

  async eventos() {
    return this.eliminados
      ? []
      : [
          { id: 'p1', dto: { peso: '400' } },
          { id: 'p2', dto: { peso: '410' } },
        ];
  }

  async eliminar() {
    this.eliminados = true;
  }
}

const solicitud = (cambios: Partial<SolicitudDeJornada> = {}): SolicitudDeJornada => ({
  fecha: '2026-11-01',
  localidadId: 'finca',
  loteId: null,
  actividad: 'pesaje',
  responsable: ' Don Pedro ',
  observaciones: null,
  ...cambios,
});

function escenario(puede: boolean) {
  const registros = new JornadasEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const pesajes = new PesajesDePrueba();
  const permisos: PermisosDelOperador = { tiene: async () => puede };
  const dependencias: DependenciasDeJornadas = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    lotes: new LotesEnMemoria(new PertenenciasEnMemoria()),
    localidades: new LocalidadesDePrueba(),
    auditoria,
    reloj: new RelojFijo('2026-12-01'),
    permisos,
    fuentesDeEventos: [pesajes],
  };
  return {
    auditoria,
    pesajes,
    registros,
    crear: new CrearJornada(dependencias),
    obtener: new ObtenerJornada(dependencias),
    cerrar: new CerrarJornada(dependencias),
    eliminar: new EliminarJornada(dependencias),
  };
}

let e: ReturnType<typeof escenario>;

beforeEach(() => {
  e = escenario(true);
});

describe('abrir y cerrar jornadas', () => {
  it('abre la jornada con el responsable recortado y la cierra una sola vez', async () => {
    const abierta = await e.crear.ejecutar(operador, solicitud());

    expect(abierta).toMatchObject({ responsable: 'Don Pedro', cerrada: false });
    expect((await e.cerrar.ejecutar(operador, abierta.id)).cerrada).toBe(true);
    await expect(e.cerrar.ejecutar(operador, abierta.id)).rejects.toThrow(CambioSinEfecto);
  });

  it('rechaza una finca que no se ve, una fecha futura y un responsable vacío', async () => {
    await expect(e.crear.ejecutar(operador, solicitud({ localidadId: 'ajena' }))).rejects.toThrow(RecursoNoEncontrado);
    await expect(e.crear.ejecutar(operador, solicitud({ fecha: '2027-01-01' }))).rejects.toThrow(FechaFutura);
    await expect(e.crear.ejecutar(operador, solicitud({ responsable: '  ' }))).rejects.toThrow(JornadaInvalida);
  });

  it('un lote que no existe no se acepta', async () => {
    await expect(e.crear.ejecutar(operador, solicitud({ loteId: Identificador.nuevo().valor }))).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });
});

describe('eliminar una jornada', () => {
  it('deja una entrada por evento con su DTO y una de la jornada, y borra los eventos', async () => {
    const jornada = await e.crear.ejecutar(operador, solicitud());

    await e.eliminar.ejecutar(operador, jornada.id);

    expect(e.auditoria.entradas.map((entrada) => [entrada.recurso, entrada.registroId, entrada.accion])).toEqual([
      ['ganaderia.pesajes', 'p1', 'eliminar'],
      ['ganaderia.pesajes', 'p2', 'eliminar'],
      ['ganaderia.jornadas', jornada.id, 'eliminar'],
    ]);
    expect(e.auditoria.entradas[0]?.anterior).toEqual({ peso: '400' });
    expect(e.pesajes.eliminados).toBe(true);
    expect(e.registros.registros.size).toBe(0);
  });

  it('sin el permiso de eliminar los pesajes que contiene, no elimina nada', async () => {
    const sinPermiso = escenario(false);
    const jornada = await sinPermiso.crear.ejecutar(operador, solicitud());

    await expect(sinPermiso.eliminar.ejecutar(operador, jornada.id)).rejects.toThrow(AccesoDenegado);
    expect(sinPermiso.pesajes.eliminados).toBe(false);
    expect(sinPermiso.registros.registros.size).toBe(1);
  });
});
