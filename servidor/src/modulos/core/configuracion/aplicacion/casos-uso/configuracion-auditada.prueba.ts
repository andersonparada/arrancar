import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { definirConfiguracion } from '../../../modulos-sistema/definicion-modulo.js';
import { AuditoriaEnMemoria, UnidadDeTrabajoEnMemoria } from '../../../compartido/pruebas/dobles-compartidos.js';
import { MotivoDeConfiguracionRequerido, NivelNoPermitido } from '../../dominio/errores.js';
import { CatalogoFijo, RepositorioConfiguracionesEnMemoria } from '../../pruebas/dobles-de-configuracion.js';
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
let establecer: EstablecerValor;
let restablecer: RestablecerValor;

beforeEach(() => {
  repositorio = new RepositorioConfiguracionesEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  unidad = new UnidadDeTrabajoEnMemoria();
  const catalogo = new CatalogoFijo({ planilla: [mismaPersona, libre] });
  const rastro = new RastroDeConfiguracion({ repositorio, auditoria, unidadDeTrabajo: unidad });
  establecer = new EstablecerValor({ repositorio, catalogo, rastro });
  restablecer = new RestablecerValor({ repositorio, catalogo, rastro });
});

const cambiar = (valor: unknown, motivo?: string) =>
  establecer.ejecutar({ ...alcance, clave: mismaPersona.clave, nivel: 'empresa', valor, usuarioId, motivo });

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
        anterior: { clave: mismaPersona.clave, nivel: 'empresa', valorAnterior: null, valorNuevo: true },
      },
      {
        recurso: 'planilla.configuracion',
        registroId: mismaPersona.clave,
        accion: 'configurar',
        motivo: 'Se contrató a un contador',
        anterior: { clave: mismaPersona.clave, nivel: 'empresa', valorAnterior: true, valorNuevo: false },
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
    expect(auditoria.entradas.at(-1)?.anterior).toEqual({
      clave: mismaPersona.clave,
      nivel: 'empresa',
      valorAnterior: true,
      valorNuevo: null,
    });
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
