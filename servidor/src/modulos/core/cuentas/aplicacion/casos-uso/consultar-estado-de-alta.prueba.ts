import { describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../compartido/aplicacion/errores.js';
import { UnidadDeTrabajoEnMemoria } from '../../../compartido/pruebas/dobles-compartidos.js';
import type { CuentaId } from '../../../compartido/dominio/identificador.js';
import { Cuenta } from '../../dominio/cuenta.js';
import type { EstadoDeInstalacionDto } from '../dto/estado-de-alta.dto.js';
import { FalloDeEstadoDeModulo, type FilaDeAlta, type LecturasDeAlta } from '../puertos/lecturas-de-alta.js';
import type { RepositorioCuentas } from '../puertos/repositorio-cuentas.js';
import { CLAVE_DEL_CONTACTO, ConsultarEstadoDeAlta, type SolicitudDeEstadoDeAlta } from './consultar-estado-de-alta.js';

const CUENTA = '11111111-1111-4111-8111-111111111111';
const EMPRESA = '22222222-2222-4222-8222-222222222222';
const TARIFA = 'cultivos.jornales.tarifa_diaria';
const solicitud: SolicitudDeEstadoDeAlta = {
  operador: { empresaId: '', cuentaId: '', usuarioId: 'soporte', esSuperacceso: true },
  cuentaId: CUENTA,
  direccionIp: '10.0.0.1',
};

interface Escenario {
  filas?: FilaDeAlta[];
  contratados?: string[];
  guiaActiva?: boolean;
  enInstalacion?: string[];
  fallaLaLectura?: boolean;
  fallanLosEstados?: boolean;
  moduloQueFalla?: string;
}

function armar(e: Escenario = {}) {
  const consultas: unknown[] = [];
  const pedidas: string[][] = [];
  const orden: string[] = [];
  const fallos: { modulo: string; error: unknown }[] = [];
  const lecturas: LecturasDeAlta = {
    async fijarTiempos() {
      orden.push('tiempos');
    },
    async filasDeAlta(_cuenta, claves) {
      orden.push('filas');
      pedidas.push([...claves]);
      if (e.fallaLaLectura) throw new Error('falló');
      return e.filas ?? [];
    },
    async registrarConsulta(entrada) {
      consultas.push(entrada);
    },
  };
  const repositorio = {
    buscar: async (id: CuentaId) =>
      id.valor === CUENTA ? Cuenta.reconstruir({ id, nombre: 'Cuenta', activa: true }) : null,
    modulosContratados: async () => e.contratados ?? [],
  } as unknown as RepositorioCuentas;
  const estados: EstadoDeInstalacionDto[] = [
    { clave: 'core.monedas_activas', descripcion: 'x', tipo: 'informativo', lista: true },
  ];
  const caso = new ConsultarEstadoDeAlta({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio,
    modulos: {
      activos: (contratados: string[]) => new Set(['core', ...contratados]),
      estados: (activos: ReadonlySet<string>) => [
        {
          clave: 'core',
          nombre: 'Núcleo',
          descripcion: '',
          esencial: true,
          dependeDe: [],
          avisoAlDesactivar: null,
          activo: true,
        },
        ...['cultivos', 'planilla'].map((clave) => ({
          clave,
          nombre: clave,
          descripcion: '',
          esencial: false,
          dependeDe: [],
          avisoAlDesactivar: null,
          activo: activos.has(clave),
        })),
      ],
    } as never,
    alta: {
      requeridas: (activos) => (activos.has('cultivos') ? [{ clave: TARIFA, descripcion: 'Tarifa diaria' }] : []),
      estadosDeLaInstalacion: async () => {
        if (e.fallanLosEstados) throw new FalloDeEstadoDeModulo(e.moduloQueFalla ?? 'planilla', new Error('falló'));
        return estados;
      },
    },
    lecturas,
    fallos: { fallo: (datos) => fallos.push(datos) },
    instalacion: {
      guiaActiva: async () => e.guiaActiva ?? true,
      definidasEnLaInstalacion: async () => new Set(e.enInstalacion ?? []),
    },
  });
  return { caso, consultas, pedidas, orden, fallos };
}

describe('consultar el estado de alta de una cuenta', () => {
  it('una cuenta sin empresas activas devuelve la lista vacía', async () => {
    const { caso } = armar({ contratados: [] });

    expect((await caso.ejecutar(solicitud)).empresas).toEqual([]);
  });

  it('con un módulo apagado, sus claves no se piden ni aparecen', async () => {
    const { caso, pedidas } = armar({
      contratados: [],
      filas: [{ empresaId: EMPRESA, clave: CLAVE_DEL_CONTACTO, definida: false }],
    });

    const estado = await caso.ejecutar(solicitud);

    expect(pedidas[0]).toEqual([CLAVE_DEL_CONTACTO]);
    expect(estado.empresas).toEqual([{ empresaId: EMPRESA, requeridas: [] }]);
    expect(estado.modulos.find((m) => m.clave === 'cultivos')?.activo).toBe(false);
  });

  it('marca cada empresa con lo definido en la empresa, la cuenta o la instalación', async () => {
    const otra = '33333333-3333-4333-8333-333333333333';
    const { caso } = armar({
      contratados: ['cultivos'],
      filas: [
        { empresaId: EMPRESA, clave: TARIFA, definida: true },
        { empresaId: otra, clave: TARIFA, definida: false },
      ],
    });

    const estado = await caso.ejecutar(solicitud);

    expect(estado.empresas.map((e) => [e.empresaId, e.requeridas[0]?.definida])).toEqual([
      [EMPRESA, true],
      [otra, false],
    ]);
    const conInstalacion = await armar({
      contratados: ['cultivos'],
      filas: [{ empresaId: otra, clave: TARIFA, definida: false }],
      enInstalacion: [TARIFA],
    }).caso.ejecutar(solicitud);
    expect(conInstalacion.empresas[0]?.requeridas[0]?.definida).toBe(true);
  });

  it('el contacto es informativo: propio de la cuenta o general de la instalación', async () => {
    const { caso } = armar({
      filas: [{ empresaId: EMPRESA, clave: CLAVE_DEL_CONTACTO, definida: true }],
      enInstalacion: [CLAVE_DEL_CONTACTO],
    });

    expect((await caso.ejecutar(solicitud)).contacto).toEqual({ propio: true, general: true });
    expect((await armar().caso.ejecutar(solicitud)).contacto).toEqual({ propio: false, general: false });
  });

  it('deja una consulta en la bitácora con la cuenta y la dirección', async () => {
    const { caso, consultas } = armar();

    await caso.ejecutar(solicitud);

    expect(consultas).toEqual([{ usuarioId: 'soporte', cuentaId: CUENTA, direccionIp: '10.0.0.1' }]);
  });

  it('si la lectura falla no registra nada', async () => {
    const { caso, consultas } = armar({ fallaLaLectura: true });

    await expect(caso.ejecutar(solicitud)).rejects.toThrow();
    expect(consultas).toEqual([]);
  });

  it('una cuenta inexistente da no encontrado y la guía apagada también', async () => {
    const { caso } = armar();
    await expect(
      caso.ejecutar({ ...solicitud, cuentaId: '99999999-9999-4999-8999-999999999999' }),
    ).rejects.toBeInstanceOf(RecursoNoEncontrado);
    await expect(armar({ guiaActiva: false }).caso.ejecutar(solicitud)).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('si fallan los estados de la instalación, el resto sigue', async () => {
    const estado = await armar({ fallanLosEstados: true }).caso.ejecutar(solicitud);

    expect(estado.instalacion).toEqual([]);
  });

  it('registra el módulo que falló', async () => {
    const { caso, fallos } = armar({ fallanLosEstados: true, moduloQueFalla: 'planilla' });

    await caso.ejecutar(solicitud);

    expect(fallos.map((f) => f.modulo)).toEqual(['planilla']);
  });

  it('fija los tiempos de espera antes de la primera lectura', async () => {
    const { caso, orden } = armar();

    await caso.ejecutar(solicitud);

    expect(orden).toEqual(['tiempos', 'filas']);
  });
});
