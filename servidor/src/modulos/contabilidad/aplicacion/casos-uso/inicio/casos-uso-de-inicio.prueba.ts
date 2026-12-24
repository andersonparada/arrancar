import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  AperturaSinEnlace,
  AperturasYaArmadas,
  CargaInicialAbierta,
  InicioConPartidas,
  InicioInvalido,
  MascaraConCuentas,
} from '../../../dominio/errores.js';
import { CuentasEnMemoria } from '../../../pruebas/dobles-de-cuentas.js';
import { CargaInicialFija, IniciosEnMemoria } from '../../../pruebas/dobles-de-inicio.js';
import { Cuenta } from '../../../dominio/cuenta.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import { MascaraDeCuentas } from '../../../dominio/mascara-de-cuentas.js';
import type { SolicitudDeInicio } from '../../dto/inicio.dto.js';
import { MarcoPorOmisionFijo, MarcosEnMemoria } from '../../../pruebas/dobles-de-estados.js';
import { FijarMarcoDelEjercicio } from '../marcos/fijar-marco-del-ejercicio.js';
import { ArmarAperturasDelInicio } from './armar-aperturas-del-inicio.js';
import { GuardarInicio } from './guardar-inicio.js';
import { ObtenerInicio } from './obtener-inicio.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeInicio> = {}): SolicitudDeInicio => ({
  fecha: '2026-01-01',
  caso: 'desde_la_carga',
  mascara: '9.9.99.99.999',
  plantilla: null,
  firmaRepresentante: null,
  firmaContador: null,
  registroDelContador: null,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let cuentas: CuentasEnMemoria;
let carga: CargaInicialFija;
let inicios: IniciosEnMemoria;
let marcos: MarcosEnMemoria;
/** Lo que el inicio le pidió a las aperturas de los módulos, en orden: `armar` o `cancelar` con la fecha del inicio. */
let pedidos: string[];
/** Si no es nulo, armar las aperturas falla con él (por ejemplo, por un enlace que falta). */
let falloAlArmar: Error | null;

function casosDeUso() {
  auditoria = new AuditoriaEnMemoria();
  cuentas = new CuentasEnMemoria();
  carga = new CargaInicialFija();
  inicios = new IniciosEnMemoria();
  marcos = new MarcosEnMemoria();
  pedidos = [];
  falloAlArmar = null;
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: inicios,
    cuentas,
    cargaInicial: carga,
    auditoria,
    resueltas: { listar: async () => [] },
    hechos: { reabrirLosSinPartida: async () => {} },
    marco: new FijarMarcoDelEjercicio({ repositorio: marcos, configuracion: new MarcoPorOmisionFijo() }),
    aperturas: {
      armar: {
        ejecutar: async (_operador: unknown, inicio: InicioContable) => {
          if (falloAlArmar) throw falloAlArmar;
          pedidos.push(`armar ${inicio.fecha}`);
          inicio.marcarIniciada({ en: new Date('2026-09-29T12:00:00Z'), por: 'usuario-1', modulos: [] });
          return 1;
        },
      },
      cancelar: {
        ejecutar: async (_operador: unknown, datos: { inicio: InicioContable }) => {
          pedidos.push(`cancelar ${datos.inicio.fecha}`);
          datos.inicio.desmarcarIniciada();
          return 1;
        },
      },
    },
  };
  return {
    obtener: new ObtenerInicio(dependencias),
    guardar: new GuardarInicio(dependencias),
    armarAperturas: new ArmarAperturasDelInicio(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('iniciar la contabilidad', () => {
  it('sin inicio, no existe', async () => {
    await expect(casos.obtener.ejecutar(operador)).rejects.toThrow(RecursoNoEncontrado);
  });

  it('inicia desde la fecha de inicio de la empresa', async () => {
    const guardado = await casos.guardar.ejecutar(operador, solicitud({ firmaRepresentante: 'Ana Pérez' }));

    expect(guardado).toMatchObject({ fecha: '2026-01-01', caso: 'desde_la_carga', firmaRepresentante: 'Ana Pérez' });
    expect(await casos.obtener.ejecutar(operador)).toEqual(guardado);
  });

  it('al iniciar fija el marco del ejercicio con el marco por omisión de ese momento', async () => {
    await casos.guardar.ejecutar(operador, solicitud());

    expect(marcos.filas).toEqual([{ desdeEjercicio: 2026, marco: 'niif_pymes', edicion: '2015' }]);
  });

  it('desde la carga, la fecha es la de inicio de la empresa', async () => {
    await expect(casos.guardar.ejecutar(operador, solicitud({ fecha: '2026-03-01' }))).rejects.toThrow(InicioInvalido);
  });

  it('exige que la empresa tenga fecha de inicio', async () => {
    carga.estado = { fechaDeInicio: null, cerrada: false };

    await expect(casos.guardar.ejecutar(operador, solicitud())).rejects.toThrow(InicioInvalido);
  });

  it('desde una fecha posterior exige la carga cerrada y una fecha después del inicio', async () => {
    const posterior = solicitud({ caso: 'posterior', fecha: '2026-07-01' });

    await expect(casos.guardar.ejecutar(operador, posterior)).rejects.toThrow(CargaInicialAbierta);
    await expect(casos.guardar.ejecutar(operador, solicitud({ caso: 'posterior' }))).rejects.toThrow(InicioInvalido);

    carga.estado = { fechaDeInicio: '2026-01-01', cerrada: true };

    expect(await casos.guardar.ejecutar(operador, posterior)).toMatchObject({ caso: 'posterior', fecha: '2026-07-01' });
  });
});

describe('cambiar el inicio', () => {
  it('cambia los firmantes sin dejar rastro de borrado', async () => {
    await casos.guardar.ejecutar(operador, solicitud());

    const cambiado = await casos.guardar.ejecutar(
      operador,
      solicitud({ firmaContador: 'Luis Gómez', registroDelContador: '1234' }),
    );

    expect(cambiado.firmaContador).toBe('Luis Gómez');
    expect(auditoria.acciones()).toEqual([]);
  });

  it('cambiar la fecha deja la auditoría con cómo estaba', async () => {
    await casos.guardar.ejecutar(operador, solicitud());
    carga.estado = { fechaDeInicio: '2026-01-01', cerrada: true };

    await casos.guardar.ejecutar(operador, solicitud({ caso: 'posterior', fecha: '2026-02-01' }));

    expect(auditoria.acciones()).toEqual(['contabilidad.inicio:corregir']);
  });

  it('la máscara se cambia mientras no haya cuentas, y después ya no', async () => {
    await casos.guardar.ejecutar(operador, solicitud());

    const cambiada = await casos.guardar.ejecutar(operador, solicitud({ mascara: '9.9.99.99' }));
    await cuentas.agregar(
      Cuenta.crear(
        Identificador.desde(operador.empresaId),
        {
          codigo: '1',
          nombre: 'Activo',
          esDeDetalle: false,
          naturaleza: 'deudora',
          tipo: 'balance',
          rubro: null,
          corriente: false,
          claseDeFlujo: null,
          esMonetaria: false,
          pideTercero: false,
          pideCentroDeCosto: false,
          esDeControl: false,
          tratamientoFiscal: 'no_aplica',
          activo: true,
        },
        { mascara: MascaraDeCuentas.desde('9.9.99.99'), padre: null },
      ),
    );

    expect(cambiada.mascara).toBe('9.9.99.99');
    await expect(casos.guardar.ejecutar(operador, solicitud({ mascara: '9.9.99.99.999' }))).rejects.toThrow(
      MascaraConCuentas,
    );
    expect(await casos.guardar.ejecutar(operador, solicitud({ mascara: '9.9.99.99' }))).toBeTruthy();
  });
});

describe('inicio con partidas contabilizadas', () => {
  it('no cambia la fecha, pero sí los firmantes', async () => {
    await casos.guardar.ejecutar(operador, solicitud());
    inicios.conPartidasContabilizadas = true;
    carga.estado = { fechaDeInicio: '2026-01-01', cerrada: true };

    const otraFecha = () => casos.guardar.ejecutar(operador, solicitud({ fecha: '2026-03-01', caso: 'posterior' }));
    const firmantes = await casos.guardar.ejecutar(operador, solicitud({ firmaRepresentante: 'Ana' }));

    await expect(otraFecha()).rejects.toThrow(InicioConPartidas);
    expect(firmantes.firmaRepresentante).toBe('Ana');
  });
});

describe('las aperturas de los módulos al iniciar', () => {
  it('desde la carga todavía abierta, no arma nada: lo hará el cierre de la carga', async () => {
    const guardado = await casos.guardar.ejecutar(operador, solicitud());

    expect(pedidos).toEqual([]);
    expect(guardado.iniciadaEn).toBeNull();
  });

  it('con la carga ya cerrada arma las aperturas y deja constancia', async () => {
    carga.estado = { fechaDeInicio: '2026-01-01', cerrada: true };

    const guardado = await casos.guardar.ejecutar(operador, solicitud({ caso: 'posterior', fecha: '2026-07-01' }));

    expect(pedidos).toEqual(['armar 2026-07-01']);
    expect(guardado.iniciadaEn).toEqual(new Date('2026-09-29T12:00:00Z'));
    expect(guardado.iniciadaPor).toBe('usuario-1');
  });

  it('cambiar la fecha cancela las aperturas armadas y las arma otra vez con la fecha nueva', async () => {
    carga.estado = { fechaDeInicio: '2026-01-01', cerrada: true };
    await casos.guardar.ejecutar(operador, solicitud({ caso: 'posterior', fecha: '2026-07-01' }));

    await casos.guardar.ejecutar(operador, solicitud({ caso: 'posterior', fecha: '2026-08-01' }));

    expect(pedidos).toEqual(['armar 2026-07-01', 'cancelar 2026-07-01', 'armar 2026-08-01']);
  });

  it('cambiar solo los firmantes no toca las aperturas', async () => {
    carga.estado = { fechaDeInicio: '2026-01-01', cerrada: true };
    await casos.guardar.ejecutar(operador, solicitud({ caso: 'posterior', fecha: '2026-07-01' }));

    await casos.guardar.ejecutar(
      operador,
      solicitud({ caso: 'posterior', fecha: '2026-07-01', firmaContador: 'Luis', registroDelContador: '9' }),
    );

    expect(pedidos).toEqual(['armar 2026-07-01']);
  });
});

describe('cuando todavía faltan los enlaces', () => {
  const posterior = () => solicitud({ caso: 'posterior', fecha: '2026-07-01' });

  it('el inicio se guarda sin las aperturas, y se arman después con el caso de uso propio', async () => {
    carga.estado = { fechaDeInicio: '2026-01-01', cerrada: true };
    falloAlArmar = new AperturaSinEnlace('puente_de_apertura', null);

    const guardado = await casos.guardar.ejecutar(operador, posterior());
    falloAlArmar = null;
    const armado = await casos.armarAperturas.ejecutar(operador);

    expect(guardado.iniciadaEn).toBeNull();
    expect(armado.iniciadaEn).not.toBeNull();
    expect(pedidos).toEqual(['armar 2026-07-01']);
  });

  it('otro error al armar sí se propaga y deshace el inicio', async () => {
    carga.estado = { fechaDeInicio: '2026-01-01', cerrada: true };
    falloAlArmar = new Error('se cayó');

    await expect(casos.guardar.ejecutar(operador, posterior())).rejects.toThrow('se cayó');
  });

  it('armarlas exige el inicio, la carga cerrada y que no estén ya armadas', async () => {
    await expect(casos.armarAperturas.ejecutar(operador)).rejects.toThrow(RecursoNoEncontrado);
    await casos.guardar.ejecutar(operador, solicitud());
    await expect(casos.armarAperturas.ejecutar(operador)).rejects.toThrow(CargaInicialAbierta);
    carga.estado = { fechaDeInicio: '2026-01-01', cerrada: true };
    await casos.armarAperturas.ejecutar(operador);
    await expect(casos.armarAperturas.ejecutar(operador)).rejects.toThrow(AperturasYaArmadas);
  });
});
