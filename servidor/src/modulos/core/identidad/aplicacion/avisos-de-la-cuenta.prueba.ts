import { describe, expect, it } from 'vitest';
import { AccesoDenegado, RecursoNoEncontrado } from '../../compartido/aplicacion/errores.js';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../compartido/pruebas/dobles-compartidos.js';
import { Usuario } from '../dominio/usuario.js';
import { NombreDeUsuario } from '../dominio/nombre-de-usuario.js';
import { AvisoALaCuenta } from './aviso-a-la-cuenta.js';
import { EntenderAviso } from './casos-uso/entender-aviso.js';
import { ListarAvisosDeLaCuenta } from './casos-uso/listar-avisos-de-la-cuenta.js';
import type { AvisoDeLaCuentaDto } from './dto/aviso.dto.js';

const operador = operadorDePrueba();

const persona = (usuario: string) =>
  Usuario.registrar({
    nombreDeUsuario: NombreDeUsuario.crear(usuario),
    nombres: 'Persona',
    apellidos: usuario,
    correo: null,
    hashContrasena: 'x',
  });

function aviso(conAccesoTotal: Usuario[]) {
  const dentro: string[][] = [];
  const enviados: string[][] = [];
  const todos = new Map(conAccesoTotal.map((uno) => [uno.id.valor, uno]));
  const caso = new AvisoALaCuenta({
    repositorio: { buscar: async (id) => todos.get(id.valor) ?? null },
    avisos: {
      conAccesoTotal: async () => [...todos.keys()],
      registrar: async (_cuenta, _aviso, ids) => void dentro.push([...ids]),
      hayOtrosUsuarios: async () => false,
      pendientesDe: async () => [],
      entender: async () => false,
    },
    correo: {
      enviar: async (_operador, _aviso, usuarios) => {
        enviados.push(usuarios.map((uno) => uno.id.valor));
        return new Set(enviados.at(-1));
      },
    },
  });
  return { caso, dentro, enviados };
}

describe('a quién se avisa', () => {
  const afectado = persona('afectada');
  const otra = persona('otra');

  it('el fin del alta y la recuperación van a todos los de acceso total y al afectado, dentro y por correo', async () => {
    for (const suceso of ['fin_del_alta', 'recuperacion'] as const) {
      const { caso, dentro, enviados } = aviso([otra]);

      await caso.avisar(operador, { suceso, usuario: afectado, motivo: 'La olvidó.' });

      expect(dentro).toEqual([[afectado.id.valor, otra.id.valor]]);
      expect(enviados).toEqual(dentro);
    }
  });

  it('lo que restablece la empresa solo se le avisa al afectado, por correo', async () => {
    const { caso, dentro, enviados } = aviso([otra]);

    await caso.avisar(operador, { suceso: 'restablecida_por_la_empresa', usuario: afectado, motivo: 'La olvidó.' });

    expect(dentro).toEqual([]);
    expect(enviados).toEqual([[afectado.id.valor]]);
  });
});

describe('«Entendido» y la lista de personas', () => {
  const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
  const pendiente = { id: 'a' } as AvisoDeLaCuentaDto;
  const personas = { propietarioDelAlta: null, conAccesoTotal: [], duenos: [] };
  const lista = (conAccesoTotal: string[], avisos: AvisoDeLaCuentaDto[]) =>
    new ListarAvisosDeLaCuenta({
      unidadDeTrabajo,
      personas: { de: async () => personas },
      avisos: {
        pendientesDe: async () => avisos,
        conAccesoTotal: async () => conAccesoTotal,
        hayOtrosUsuarios: async () => true,
        registrar: async () => undefined,
        entender: async () => true,
      },
    }).ejecutar(operador);

  it('las personas solo las ve quien hoy tiene acceso total y tiene algo pendiente', async () => {
    expect((await lista([operador.usuarioId], [pendiente])).personas).toEqual(personas);
    expect((await lista([], [pendiente])).personas).toBeNull();
    expect((await lista([operador.usuarioId], [])).personas).toBeNull();
    const marcado = { ...pendiente, entendidoEn: new Date() };
    expect((await lista([operador.usuarioId], [marcado])).personas).toBeNull();
  });

  it('solo dice que hay otros usuarios mientras quede algo sin marcar', async () => {
    expect((await lista([], [pendiente])).hayOtrosUsuarios).toBe(true);
    expect((await lista([], [{ ...pendiente, entendidoEn: new Date() }])).hayOtrosUsuarios).toBe(false);
  });

  it('soporte no marca nada, y nadie marca el de otro', async () => {
    const entender = new EntenderAviso({ unidadDeTrabajo, avisos: { entender: async () => false } });

    await expect(entender.ejecutar(operadorDePrueba({ esSuperacceso: true }), 'a')).rejects.toThrow(AccesoDenegado);
    await expect(entender.ejecutar(operador, 'a')).rejects.toThrow(RecursoNoEncontrado);
  });
});
