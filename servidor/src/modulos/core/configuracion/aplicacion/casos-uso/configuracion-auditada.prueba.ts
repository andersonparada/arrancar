import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { definirConfiguracion } from '../../../modulos-sistema/definicion-modulo.js';
import { AuditoriaEnMemoria, UnidadDeTrabajoEnMemoria } from '../../../compartido/pruebas/dobles-compartidos.js';
import { MotivoDeConfiguracionRequerido, NivelNoPermitido } from '../../dominio/errores.js';
import {
  CatalogoFijo,
  InstalacionFija,
  RepositorioConfiguracionesEnMemoria,
} from '../../pruebas/dobles-de-configuracion.js';
import { RastroDeConfiguracion } from '../rastro-de-configuracion.js';
import { EstablecerValor } from './establecer-valor.js';
import { RestablecerValor } from './restablecer-valor.js';

const mismaPersona = definirConfiguracion({
  clave: 'planilla.aprobacion.misma_persona',
  descripcion: 'Permite que quien calcula apruebe.',
  esquema: z.boolean(),
  predeterminado: false,
  niveles: ['empresa'],
  auditada: true,
});
const tope = definirConfiguracion({
  clave: 'planilla.aprobacion.tope',
  descripcion: 'Tope de ejemplo que también se hereda del archivo del servidor.',
  esquema: z.number(),
  predeterminado: 100,
  niveles: ['instalacion', 'cuenta', 'empresa'],
  auditada: true,
});
const libre = definirConfiguracion({
  clave: 'planilla.reportes.pie',
  descripcion: 'Pie de los reportes.',
  esquema: z.string(),
  predeterminado: '',
  niveles: ['empresa'],
});

const cuentaId = crypto.randomUUID();
const empresaId = crypto.randomUUID();
const usuarioId = crypto.randomUUID();
const alcance = { destino: { cuentaId, empresaId }, modulosActivos: new Set(['planilla']) };

let repositorio: RepositorioConfiguracionesEnMemoria;
let auditoria: AuditoriaEnMemoria;
let unidad: UnidadDeTrabajoEnMemoria;
let deInstalacion: Record<string, unknown>;
let establecer: EstablecerValor;
let restablecer: RestablecerValor;

beforeEach(() => {
  repositorio = new RepositorioConfiguracionesEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  unidad = new UnidadDeTrabajoEnMemoria();
  deInstalacion = {};
  const catalogo = new CatalogoFijo({ planilla: [mismaPersona, tope, libre] });
  const rastro = new RastroDeConfiguracion({
    repositorio,
    auditoria,
    unidadDeTrabajo: unidad,
    instalacion: new InstalacionFija(deInstalacion),
  });
  establecer = new EstablecerValor({ repositorio, catalogo, rastro });
  restablecer = new RestablecerValor({ repositorio, catalogo, rastro });
});

const cambiar = (valor: unknown, motivo?: string) =>
  establecer.ejecutar({ ...alcance, clave: mismaPersona.clave, nivel: 'empresa', valor, usuarioId, motivo });

type Fila = [unknown, string, unknown, unknown, unknown];

/** El `anterior` de una entrada de `misma_persona`: lo que regía, de dónde venía, lo guardado, lo nuevo y lo que queda. */
function rastroDe(...[valorAnterior, origenAnterior, guardadoEnElNivel, valorNuevo, valorQueQueda]: Fila) {
  const base = { clave: mismaPersona.clave, nivel: 'empresa' };
  return { ...base, valorAnterior, origenAnterior, guardadoEnElNivel, valorNuevo, valorQueQueda };
}

describe('el valor que regía', () => {
  const cambiarElTope = (nivel: 'cuenta' | 'empresa', valor: number) =>
    establecer.ejecutar({ ...alcance, clave: tope.clave, nivel, valor, usuarioId, motivo: 'Ajuste' });
  const ultimo = () => auditoria.entradas.at(-1)?.anterior;

  it('es el del archivo de instalación cuando nadie lo cambió', async () => {
    deInstalacion[tope.clave] = 500;
    await cambiarElTope('empresa', 1);

    expect(ultimo()).toMatchObject({ valorAnterior: 500, origenAnterior: 'instalacion', guardadoEnElNivel: null });
  });

  it('es el heredado de la cuenta, y al restablecer queda otra vez ese', async () => {
    await cambiarElTope('cuenta', 200);
    await cambiarElTope('empresa', 300);
    expect(ultimo()).toMatchObject({ valorAnterior: 200, origenAnterior: 'cuenta', guardadoEnElNivel: null });

    await restablecer.ejecutar({ ...alcance, clave: tope.clave, nivel: 'empresa', usuarioId, motivo: 'Vuelve' });
    expect(ultimo()).toMatchObject({ valorAnterior: 300, guardadoEnElNivel: 300, valorQueQueda: 200 });
  });

  it('al cambiar la cuenta sigue rigiendo lo de la empresa, sin perder lo que la cuenta tenía', async () => {
    await cambiarElTope('cuenta', 200);
    await cambiarElTope('empresa', 300);
    await cambiarElTope('cuenta', 250);

    expect(ultimo()).toMatchObject({ valorAnterior: 300, origenAnterior: 'empresa', guardadoEnElNivel: 200 });
  });

  it('el módulo recibe lo que regía y lo que queda, no lo guardado', async () => {
    const recibidos: unknown[] = [];
    tope.alCambiar = async (cambio) => void recibidos.push([cambio.valorAnterior, cambio.valorNuevo]);
    await cambiarElTope('empresa', 1);
    await restablecer.ejecutar({ ...alcance, clave: tope.clave, nivel: 'empresa', usuarioId, motivo: 'Vuelve' });
    delete tope.alCambiar;

    expect(recibidos).toEqual([
      [100, 1],
      [1, 100],
    ]);
  });
});

describe('configuración auditada', () => {
  it('sin motivo no cambia nada ni audita', async () => {
    await expect(cambiar(true)).rejects.toThrow(MotivoDeConfiguracionRequerido);
    await expect(cambiar(true, '   ')).rejects.toThrow(MotivoDeConfiguracionRequerido);

    expect(repositorio.guardados).toHaveLength(0);
    expect(auditoria.entradas).toHaveLength(0);
  });

  it('guarda el valor y deja el rastro con antes, después y motivo, en la unidad de trabajo de la empresa', async () => {
    await cambiar(true, 'Empresa de una sola persona');
    await cambiar(false, ' Se contrató a un contador ');

    expect(auditoria.entradas).toEqual([
      {
        recurso: 'planilla.configuracion',
        registroId: mismaPersona.clave,
        accion: 'configurar',
        motivo: 'Empresa de una sola persona',
        anterior: rastroDe(false, 'predeterminado', null, true, true),
      },
      {
        recurso: 'planilla.configuracion',
        registroId: mismaPersona.clave,
        accion: 'configurar',
        motivo: 'Se contrató a un contador',
        anterior: rastroDe(true, 'empresa', true, false, false),
      },
    ]);
    expect(unidad.contextos[0]).toEqual({ cuentaId, empresaId, usuarioId });
  });

  it('restablecer también exige el motivo y queda auditado', async () => {
    await cambiar(true, 'Prueba');
    const pedido = { ...alcance, clave: mismaPersona.clave, nivel: 'empresa' as const, usuarioId };

    await expect(restablecer.ejecutar(pedido)).rejects.toThrow(MotivoDeConfiguracionRequerido);
    await restablecer.ejecutar({ ...pedido, motivo: 'Se vuelve al control estricto' });

    expect(repositorio.guardados).toHaveLength(0);
    expect(auditoria.entradas.at(-1)?.anterior).toEqual(rastroDe(true, 'empresa', true, null, false));
  });

  it('una variable auditada no se cambia sin empresa (nivel de instalación)', async () => {
    const sinEmpresa = { destino: { cuentaId: null, empresaId: null }, modulosActivos: alcance.modulosActivos };
    const pedido = { ...sinEmpresa, clave: mismaPersona.clave, nivel: 'empresa' as const, valor: true, usuarioId };

    await expect(establecer.ejecutar({ ...pedido, motivo: 'x' })).rejects.toThrow(NivelNoPermitido);
  });

  it('una variable sin la marca no pide motivo ni audita', async () => {
    await establecer.ejecutar({ ...alcance, clave: libre.clave, nivel: 'empresa', valor: 'Gracias', usuarioId });

    expect(repositorio.guardados).toHaveLength(1);
    expect(auditoria.entradas).toHaveLength(0);
    expect(unidad.contextos).toHaveLength(0);
  });
});
