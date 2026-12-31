import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { AuditoriaEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { DatosDeFormaConCertificador } from '../../../dominio/forma-con-certificador.js';
import { FormaInvalida } from '../../../dominio/forma-de-venta.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import { ReferenciasDeFormaEnMemoria } from '../../../pruebas/dobles-de-formas.js';
import { CajaNoEncontrada } from '../../errores-de-numeracion.js';
import type {
  FormaConCertificadorDto,
  RepositorioFormasConCertificador,
} from '../../puertos/puertos-de-formas-con-certificador.js';
import { ActualizarFormaConCertificador } from './actualizar-forma-con-certificador.js';
import { CrearFormaConCertificador } from './crear-forma-con-certificador.js';

const operador = operadorDePrueba();
const CAJA_A = randomUUID();
const CAJA_B = randomUUID();

function repositorioEnMemoria(): RepositorioFormasConCertificador {
  const formas = new Map<string, FormaConCertificadorDto>();
  const guardar = (forma: FormaConCertificadorDto) => (formas.set(forma.id, forma), forma);
  return {
    listar: async () => [...formas.values()],
    buscar: async (id) => formas.get(id) ?? null,
    conexionDisponible: async () => true,
    agregar: async (_empresaId, datos) => guardar({ ...datos, id: randomUUID(), activa: true }),
    actualizar: async (anterior, datos) => guardar({ ...anterior, ...datos }),
    cambiarConexion: async () => {},
    cambiarEstado: async () => {},
    contarPedidosSinEntregar: async () => 0,
    eliminar: async () => {},
  };
}

function armar() {
  const referencias = new ReferenciasDeFormaEnMemoria();
  referencias.cajas.add(CAJA_A).add(CAJA_B);
  const dependencias = {
    guardia: guardiaDePrueba(),
    repositorio: repositorioEnMemoria(),
    modulos: { exigirActivos: async () => {} },
    referencias,
    auditoria: new AuditoriaEnMemoria(),
  };
  return {
    referencias,
    crear: new CrearFormaConCertificador(dependencias),
    actualizar: new ActualizarFormaConCertificador(dependencias),
  };
}

const datos = (cambios: Partial<DatosDeFormaConCertificador> = {}): DatosDeFormaConCertificador => ({
  nombre: 'Factura del mostrador',
  conexionId: 'conexion',
  tipoDte: 'FACT',
  localidadId: 'localidad',
  admiteCredito: false,
  aplicaATodasLasCajas: false,
  aplicaATodosLosUsuarios: true,
  cajas: [CAJA_A, CAJA_B],
  usuarios: [],
  ...cambios,
});

/** Una forma en las cajas A y B, y un usuario que solo ve la caja A. */
async function formaConUnaCajaOculta() {
  const casos = armar();
  const forma = await casos.crear.ejecutar(operador, datos());
  casos.referencias.cajas.delete(CAJA_B);
  return { ...casos, forma };
}

describe('el alcance de una forma con certificador', () => {
  it('la caja que no ve se conserva aunque no llegue', async () => {
    const { actualizar, forma } = await formaConUnaCajaOculta();

    const actual = await actualizar.ejecutar(operador, { formaId: forma.id, datos: datos({ cajas: [CAJA_A] }) });

    expect(actual.cajas).toEqual([CAJA_A, CAJA_B]);
  });

  it('no puede ponerla en una caja que no ve, ni al crear ni al editar', async () => {
    const { actualizar, crear, referencias } = armar();
    const forma = await crear.ejecutar(operador, datos({ cajas: [CAJA_A] }));
    referencias.cajas.delete(CAJA_B);

    await expect(actualizar.ejecutar(operador, { formaId: forma.id, datos: datos() })).rejects.toThrow(
      CajaNoEncontrada,
    );
    await expect(crear.ejecutar(operador, datos())).rejects.toThrow(CajaNoEncontrada);
  });

  it('solo quien ve todas las cajas cambia «todas las cajas»', async () => {
    const { actualizar, forma } = await formaConUnaCajaOculta();
    const cambio = { formaId: forma.id, datos: datos({ aplicaATodasLasCajas: true, cajas: [] }) };
    const jefe = operadorDePrueba({ recursosAlcanceTotal: ['cuentas-por-cobrar.cajas'] });

    await expect(actualizar.ejecutar(operador, cambio)).rejects.toThrow(AccesoDenegado);
    expect((await actualizar.ejecutar(jefe, cambio)).aplicaATodasLasCajas).toBe(true);
  });

  it('no admite un usuario que no es de la empresa, ni al crear ni al editar', async () => {
    const { actualizar, crear } = armar();
    const forma = await crear.ejecutar(operador, datos());
    const ajeno = datos({ aplicaATodosLosUsuarios: false, usuarios: [randomUUID()] });

    await expect(actualizar.ejecutar(operador, { formaId: forma.id, datos: ajeno })).rejects.toThrow(FormaInvalida);
    await expect(crear.ejecutar(operador, ajeno)).rejects.toThrow(FormaInvalida);
  });
});
